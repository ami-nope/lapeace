import asyncio
import base64
from contextlib import asynccontextmanager
import hashlib
import hmac
import json
import logging
import math
import os
import re
import tempfile
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from typing import Any, Literal
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from awg_provisioning import (
    AWGClientConflict,
    AWGClientNotFound,
    AWGPeerClient,
    AWGProvisioningError,
)
from dynamic_ssh import dynamic_sync_loop

INTERFACE_PATTERN = re.compile(r"^[A-Za-z0-9_.-]{1,15}$")
FINGERPRINT_BYTES = 8
HISTORY_DAYS = 31
IST = ZoneInfo("Asia/Kolkata")

@asynccontextmanager
async def lifespan(application: FastAPI):
    tasks = [asyncio.create_task(quota_enforcement_loop())]
    if os.environ.get("DYNAMIC_SSH_ENABLED", "").lower() == "true":
        tasks.append(asyncio.create_task(dynamic_sync_loop()))
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        for task in tasks:
            try:
                await task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title="Amii VPN Agent",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


class AddPeerRequest(BaseModel):
    label: str = Field(min_length=1, max_length=48, pattern=r"^[A-Za-z0-9 _.-]+$")
    daily_limit_bytes: int | None = Field(default=None, ge=1)
    upload_limit_bps: int | None = Field(default=None, ge=1)
    download_limit_bps: int | None = Field(default=None, ge=1)


class ClientPolicy(BaseModel):
    peer_id: str = Field(alias="peerId", pattern=r"^[a-f0-9]{64}$")
    plan_id: str | None = Field(default=None, alias="planId")
    plan_quota_bytes: int | None = Field(default=None, alias="planQuotaBytes", ge=1)
    plan_baseline_upload_bytes: int = Field(default=0, alias="planBaselineUploadBytes", ge=0)
    plan_baseline_download_bytes: int = Field(default=0, alias="planBaselineDownloadBytes", ge=0)
    plan_baseline_date: str = Field(default="1970-01-01", alias="planBaselineDate", pattern=r"^\d{4}-\d{2}-\d{2}$")
    emergency_quota_bytes: int | None = Field(default=None, alias="emergencyQuotaBytes", ge=1)
    daily_quota_bytes: int | None = Field(default=None, alias="dailyQuotaBytes", ge=1)
    monthly_quota_bytes: int | None = Field(default=None, alias="monthlyQuotaBytes", ge=1)
    upload_limit_bps: int | None = Field(default=None, alias="uploadLimitBps", ge=1)
    download_limit_bps: int | None = Field(default=None, alias="downloadLimitBps", ge=1)
    daily_baseline_upload_bytes: int = Field(default=0, alias="dailyBaselineUploadBytes", ge=0)
    daily_baseline_download_bytes: int = Field(default=0, alias="dailyBaselineDownloadBytes", ge=0)
    daily_baseline_date: str = Field(alias="dailyBaselineDate", pattern=r"^\d{4}-\d{2}-\d{2}$")
    monthly_baseline_upload_bytes: int = Field(default=0, alias="monthlyBaselineUploadBytes", ge=0)
    monthly_baseline_download_bytes: int = Field(default=0, alias="monthlyBaselineDownloadBytes", ge=0)
    monthly_baseline_date: str = Field(
        default="1970-01-01", alias="monthlyBaselineDate", pattern=r"^\d{4}-\d{2}-\d{2}$"
    )


class ClientPoliciesRequest(BaseModel):
    policies: list[ClientPolicy] = Field(max_length=500)


class WarpRequest(BaseModel):
    action: Literal["restart", "on", "off", "status"] = "restart"


def settings() -> tuple[str, Path, str]:
    token = os.environ.get("PANEL_API_TOKEN", "")
    interface = os.environ.get("AWG_INTERFACE", "awg1")
    monitor_file = Path(
        os.environ.get("MONITOR_STATE_FILE", "/opt/lapeace/data/usage.json")
    )
    if len(token) < 32:
        raise HTTPException(status_code=503, detail="Agent API token is not configured.")
    if not INTERFACE_PATTERN.fullmatch(interface):
        raise HTTPException(status_code=503, detail="Configured interface name is invalid.")
    return token, monitor_file, interface


def policy_state_path() -> Path:
    return Path(
        os.environ.get(
            "CLIENT_POLICY_STATE_FILE",
            "/opt/lapeace/data/client-policies.json",
        )
    )


def _read_policy_state() -> dict[str, Any]:
    path = policy_state_path()
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"version": 1, "policies": []}
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise RuntimeError("Client policy state is unavailable or malformed.") from error
    if (
        not isinstance(payload, dict)
        or payload.get("version") != 1
        or not isinstance(payload.get("policies"), list)
    ):
        raise RuntimeError("Client policy state has an invalid format.")
    normalized: list[dict[str, Any]] = []
    for raw in payload["policies"]:
        if not isinstance(raw, dict):
            raise RuntimeError("Client policy state contains an invalid policy.")
        peer_id = raw.get("peerId")
        if not isinstance(peer_id, str) or not re.fullmatch(r"[a-f0-9]{64}", peer_id):
            raise RuntimeError("Client policy state contains an invalid peer identifier.")
        for name in (
            "dailyBaselineUploadBytes", "dailyBaselineDownloadBytes",
            "monthlyBaselineUploadBytes", "monthlyBaselineDownloadBytes",
        ):
            value = raw.get(name, 0)
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise RuntimeError("Client policy state contains an invalid baseline.")
            raw[name] = value
        for name in (
            "planQuotaBytes",
            "emergencyQuotaBytes",
            "dailyQuotaBytes", "monthlyQuotaBytes", "uploadLimitBps", "downloadLimitBps",
        ):
            value = raw.get(name)
            if value is not None and (
                isinstance(value, bool) or not isinstance(value, int) or value < 1
            ):
                raise RuntimeError("Client policy state contains an invalid policy value.")
        for name in ("dailyBaselineDate", "monthlyBaselineDate", "planBaselineDate"):
            value = raw.get(name, raw.get("dailyBaselineDate"))
            try:
                date.fromisoformat(value)
            except (TypeError, ValueError) as error:
                raise RuntimeError("Client policy state contains an invalid date.") from error
            raw[name] = value
        for name in ("planBaselineUploadBytes", "planBaselineDownloadBytes"):
            value = raw.get(name, 0)
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise RuntimeError("Client policy state contains an invalid baseline.")
            raw[name] = value
        normalized.append(raw)
    payload["policies"] = normalized
    return payload


def _write_policy_state(policies: list[dict[str, Any]]) -> None:
    path = policy_state_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
    )
    try:
        os.fchmod(descriptor, 0o640)
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            descriptor = -1
            json.dump(
                {"version": 1, "policies": policies},
                output,
                separators=(",", ":"),
                sort_keys=True,
            )
            output.flush()
            os.fsync(output.fileno())
        os.replace(temporary, path)
        temporary = ""
    finally:
        if descriptor >= 0:
            os.close(descriptor)
        if temporary and os.path.exists(temporary):
            os.unlink(temporary)


def _monthly_usage(peer: dict[str, Any], policy: dict[str, Any], today: date) -> int | None:
    """Return actual current-month usage, or None when history is incomplete.

    Quota enforcement deliberately refuses to infer a missing day.  The web
    account view may estimate missing historical days for reporting, but this
    path only consumes the monitor's actual daily counters.
    """
    history = {
        entry["date"]: entry
        for entry in peer.get("usageHistory", [])
        if isinstance(entry, dict) and isinstance(entry.get("date"), str)
    }
    month_start = date(today.year, today.month, 1)
    try:
        baseline_date = date.fromisoformat(
            policy.get("monthlyBaselineDate", "1970-01-01")
        )
    except (TypeError, ValueError):
        return None
    start = max(month_start, baseline_date)
    total = 0
    cursor = start
    while cursor <= today:
        key = cursor.isoformat()
        entry = history.get(key)
        if not entry:
            return None
        upload = entry.get("uploadBytes")
        download = entry.get("downloadBytes")
        if (
            isinstance(upload, bool)
            or not isinstance(upload, int)
            or upload < 0
            or isinstance(download, bool)
            or not isinstance(download, int)
            or download < 0
        ):
            return None
        if cursor == baseline_date and baseline_date >= month_start:
            upload = max(0, upload - policy.get("monthlyBaselineUploadBytes", 0))
            download = max(0, download - policy.get("monthlyBaselineDownloadBytes", 0))
        total += upload + download
        cursor += timedelta(days=1)
    return total


def _plan_usage(peer: dict[str, Any], policy: dict[str, Any], today: date) -> int | None:
    """Return observed usage since a one-time plan was assigned."""
    history = {
        entry["date"]: entry
        for entry in peer.get("usageHistory", [])
        if isinstance(entry, dict) and isinstance(entry.get("date"), str)
    }
    try:
        baseline_date = date.fromisoformat(policy.get("planBaselineDate", "1970-01-01"))
    except (TypeError, ValueError):
        return None
    if baseline_date > today:
        return None
    total = 0
    cursor = baseline_date
    while cursor <= today:
        entry = history.get(cursor.isoformat())
        if not entry:
            return None
        upload = entry.get("uploadBytes")
        download = entry.get("downloadBytes")
        if (
            isinstance(upload, bool) or not isinstance(upload, int) or upload < 0 or
            isinstance(download, bool) or not isinstance(download, int) or download < 0
        ):
            return None
        if cursor == baseline_date:
            upload = max(0, upload - policy.get("planBaselineUploadBytes", 0))
            download = max(0, download - policy.get("planBaselineDownloadBytes", 0))
        total += upload + download
        cursor += timedelta(days=1)
    return total


async def evaluate_quota_policies(now: datetime | None = None) -> None:
    policies = _read_policy_state()["policies"]
    if not policies:
        return
    monitor_path = Path(
        os.environ.get("MONITOR_STATE_FILE", "/opt/lapeace/data/usage.json")
    )
    interface = os.environ.get("AWG_INTERFACE", "awg1")
    document = _read_json(monitor_path)
    snapshot = build_dashboard_snapshot(document, interface)
    peers = {peer["id"]: peer for peer in snapshot["peers"]}
    if now is None:
        current = datetime.now(IST)
    elif now.tzinfo is None:
        current = now.replace(tzinfo=IST)
    else:
        current = now.astimezone(IST)
    next_midnight = datetime.combine(
        current.date() + timedelta(days=1), time.min, tzinfo=IST
    ).isoformat()
    client = awg_peer_client()
    for policy in policies:
        peer_id = policy["peerId"]
        daily_quota = policy.get("dailyQuotaBytes")
        monthly_quota = policy.get("monthlyQuotaBytes")
        plan_quota = policy.get("planQuotaBytes")
        try:
            client.set_limits(
                peer_id,
                policy.get("uploadLimitBps"),
                policy.get("downloadLimitBps"),
            )
            if daily_quota is None:
                client.set_quota_block(peer_id, False, None)
            if monthly_quota is None:
                client.set_monthly_quota_block(peer_id, False, None)
            if plan_quota is None and hasattr(client, "set_plan_quota_block"):
                client.set_plan_quota_block(peer_id, False)
            peer = peers.get(peer_id)
            if peer is None:
                continue
            if daily_quota is not None:
                if policy.get("dailyBaselineDate") == current.date().isoformat():
                    upload = max(
                        0,
                        peer["dailyUploadBytes"]
                        - policy.get("dailyBaselineUploadBytes", 0),
                    )
                    download = max(
                        0,
                        peer["dailyDownloadBytes"]
                        - policy.get("dailyBaselineDownloadBytes", 0),
                    )
                else:
                    upload = peer["dailyUploadBytes"]
                    download = peer["dailyDownloadBytes"]
                daily_reached = upload + download >= daily_quota
                client.set_quota_block(
                    peer_id,
                    daily_reached,
                    next_midnight if daily_reached else None,
                )
            if monthly_quota is not None:
                monthly_usage = _monthly_usage(peer, policy, current.date())
                if monthly_usage is not None:
                    monthly_reached = monthly_usage >= monthly_quota
                    client.set_monthly_quota_block(
                        peer_id,
                        monthly_reached,
                        current.strftime("%Y-%m") if monthly_reached else None,
                    )
            if plan_quota is not None:
                plan_usage = _plan_usage(peer, policy, current.date())
                if plan_usage is not None:
                    client.set_plan_quota_block(peer_id, plan_usage >= plan_quota)
        except AWGClientNotFound:
            continue


async def quota_enforcement_loop() -> None:
    while True:
        try:
            await evaluate_quota_policies()
        except asyncio.CancelledError:
            raise
        except Exception:
            logging.exception("Traffic policy enforcement cycle failed.")
        await asyncio.sleep(10)


def require_token(authorization: str | None = Header(default=None)) -> None:
    token, _, _ = settings()
    supplied = ""
    if authorization and authorization.startswith("Bearer "):
        supplied = authorization[7:]
    if not hmac.compare_digest(supplied, token):
        raise HTTPException(status_code=401, detail="Authentication required.")


def fingerprint(public_key: str) -> str:
    try:
        raw_key = base64.b64decode(public_key, validate=True)
    except (ValueError, base64.binascii.Error) as error:
        raise ValueError("Invalid public key in peer snapshot.") from error
    if len(raw_key) != 32:
        raise ValueError("Unexpected public key length in peer snapshot.")
    return hashlib.sha256(raw_key).hexdigest()[: FINGERPRINT_BYTES * 2]


def parse_awg_dump(output: str, now: int | None = None) -> list[dict[str, Any]]:
    sampled_at = int(datetime.now(timezone.utc).timestamp()) if now is None else now
    lines = output.splitlines()
    if not lines or len(lines[0].split("\t")) < 4:
        raise ValueError("AWG returned an empty interface dump.")

    peers: list[dict[str, Any]] = []
    for line in lines[1:]:
        fields = line.split("\t")
        if len(fields) < 8:
            raise ValueError("AWG returned an incomplete peer record.")
        public_key, _preshared_key, _endpoint, allowed_ips = fields[:4]
        try:
            handshake_at = int(fields[4])
            rx_bytes = int(fields[5])
            tx_bytes = int(fields[6])
        except ValueError as error:
            raise ValueError("AWG returned invalid peer counters.") from error

        peers.append(
            {
                "id": hashlib.sha256(public_key.encode("ascii")).hexdigest(),
                "fingerprint": fingerprint(public_key),
                "allowedIps": [item for item in allowed_ips.split(",") if item],
                "status": (
                    "connected"
                    if handshake_at > 0
                    and sampled_at - handshake_at
                    <= int(os.environ.get("HANDSHAKE_FRESH_SECONDS", "180"))
                    else "idle"
                ),
                "handshakeAt": handshake_at or None,
                "rxBytes": rx_bytes,
                "txBytes": tx_bytes,
            }
        )
    return peers


def _read_json(path: Path) -> dict[str, Any]:
    try:
        with path.open("r", encoding="utf-8") as monitor_file:
            document = json.load(monitor_file)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail="Monitor state file is missing.") from error
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=503, detail="Monitor state file is unavailable or malformed."
        ) from error

    if not isinstance(document, dict):
        raise HTTPException(status_code=503, detail="Monitor state has an invalid format.")
    required = {"version", "last_sample", "peers", "daily_usage", "snapshot"}
    if not required.issubset(document):
        raise HTTPException(status_code=503, detail="Monitor state is missing required fields.")
    if not isinstance(document["peers"], (dict, list)):
        raise HTTPException(status_code=503, detail="Monitor peer counters have an invalid format.")
    if not isinstance(document["daily_usage"], dict):
        raise HTTPException(status_code=503, detail="Monitor daily usage has an invalid format.")
    return document


def _sample_time(value: Any) -> str:
    if isinstance(value, bool):
        raise ValueError("Invalid monitor sample time.")
    if isinstance(value, (int, float)):
        if not math.isfinite(value):
            raise ValueError("Invalid monitor sample time.")
        return datetime.fromtimestamp(value, timezone.utc).isoformat()
    if not isinstance(value, str) or not value:
        raise ValueError("Invalid monitor sample time.")
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("Invalid monitor sample time.") from error
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=IST)
    return parsed.isoformat()


def _snapshot_records(snapshot: Any) -> list[dict[str, Any]]:
    if isinstance(snapshot, list):
        records = [(None, item) for item in snapshot]
    elif isinstance(snapshot, dict):
        if "peers" in snapshot:
            peers = snapshot["peers"]
            if isinstance(peers, list):
                records = [(None, item) for item in peers]
            elif isinstance(peers, dict):
                records = list(peers.items())
            else:
                raise ValueError("Monitor snapshot peers have an invalid format.")
        elif not snapshot:
            records = []
        elif "public_key" in snapshot:
            records = [(None, snapshot)]
        else:
            records = list(snapshot.items())
    else:
        raise ValueError("Monitor snapshot has an invalid format.")

    result: list[dict[str, Any]] = []
    for key, record in records:
        if not isinstance(record, dict):
            raise ValueError("Monitor snapshot contains an invalid peer.")
        peer = dict(record)
        if "public_key" not in peer and isinstance(key, str):
            peer["public_key"] = key
        result.append(peer)
    return result


def _number(value: Any, field: str, *, integer: bool = False) -> int | float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Invalid monitor peer field: {field}.")
    if not math.isfinite(value) or value < 0:
        raise ValueError(f"Invalid monitor peer field: {field}.")
    if integer and not isinstance(value, int):
        raise ValueError(f"Invalid monitor peer field: {field}.")
    return value


def _handshake_timestamp(value: Any) -> int | None:
    if value is None or value == 0:
        return None
    if isinstance(value, bool):
        raise ValueError("Invalid latest handshake.")
    if isinstance(value, (int, float)):
        if not math.isfinite(value) or value < 0:
            raise ValueError("Invalid latest handshake.")
        return int(value)
    if isinstance(value, str):
        try:
            return int(value)
        except ValueError:
            try:
                parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError as error:
                raise ValueError("Invalid latest handshake.") from error
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=IST)
            return int(parsed.timestamp())
    raise ValueError("Invalid latest handshake.")


def _peer_output(record: dict[str, Any]) -> dict[str, Any]:
    required = {
        "public_key",
        "ips",
        "upload_bytes",
        "download_bytes",
        "latest_handshake",
        "upload_mbps",
        "download_mbps",
        "connected",
        "daily_upload_bytes",
        "daily_download_bytes",
    }
    if not required.issubset(record):
        raise ValueError("Monitor snapshot peer is missing required fields.")
    public_key = record["public_key"]
    if not isinstance(public_key, str) or not public_key:
        raise ValueError("Monitor snapshot peer has an invalid public key.")

    ips = record["ips"]
    if isinstance(ips, str):
        allowed_ips = [item.strip() for item in ips.split(",") if item.strip()]
    elif isinstance(ips, list) and all(isinstance(item, str) for item in ips):
        allowed_ips = ips
    else:
        raise ValueError("Monitor snapshot peer has invalid IP information.")

    connected = record["connected"]
    if not isinstance(connected, bool):
        raise ValueError("Monitor snapshot peer has an invalid connection status.")

    upload_bytes = int(_number(record["upload_bytes"], "upload_bytes", integer=True))
    download_bytes = int(_number(record["download_bytes"], "download_bytes", integer=True))
    upload_mbps = float(_number(record["upload_mbps"], "upload_mbps"))
    download_mbps = float(_number(record["download_mbps"], "download_mbps"))
    daily_upload_bytes = int(
        _number(record["daily_upload_bytes"], "daily_upload_bytes", integer=True)
    )
    daily_download_bytes = int(
        _number(record["daily_download_bytes"], "daily_download_bytes", integer=True)
    )

    return {
        "id": hashlib.sha256(public_key.encode("utf-8")).hexdigest(),
        "fingerprint": fingerprint(public_key),
        "allowedIps": allowed_ips,
        "status": "connected" if connected else "idle",
        "rxBytes": upload_bytes,
        "txBytes": download_bytes,
        "rxBps": upload_mbps * 1_000_000 / 8,
        "txBps": download_mbps * 1_000_000 / 8,
        "handshakeAt": _handshake_timestamp(record["latest_handshake"]),
        "todayBytes": daily_upload_bytes + daily_download_bytes,
        "dailyUploadBytes": daily_upload_bytes,
        "dailyDownloadBytes": daily_download_bytes,
    }


def _usage_counts(value: Any) -> tuple[int, int]:
    if not isinstance(value, dict):
        raise ValueError("Monitor daily usage entry has an invalid format.")
    upload = value.get(
        "upload_bytes", value.get("daily_upload_bytes", value.get("upload"))
    )
    download = value.get(
        "download_bytes", value.get("daily_download_bytes", value.get("download"))
    )
    if upload is None or download is None:
        raise ValueError("Monitor daily usage entry is missing upload/download counters.")
    return (
        int(_number(upload, "daily upload", integer=True)),
        int(_number(download, "daily download", integer=True)),
    )


def _peer_usage_history(
    daily_usage: dict[str, Any],
) -> tuple[dict[str, dict[str, dict[str, int]]], set[str]]:
    usage_by_peer: dict[str, dict[str, dict[str, int]]] = {}
    dates: set[str] = set()
    for outer_key, outer_value in daily_usage.items():
        if not isinstance(outer_key, str) or not isinstance(outer_value, dict):
            raise ValueError("Monitor daily usage has an invalid entry.")

        try:
            date.fromisoformat(outer_key)
            is_date_key = True
        except ValueError:
            is_date_key = False

        if is_date_key:
            entries = [
                (peer_key, outer_key, usage)
                for peer_key, usage in outer_value.items()
            ]
        else:
            entries = [
                (outer_key, day, usage)
                for day, usage in outer_value.items()
                if isinstance(day, str)
            ]

        for public_key, day, usage in entries:
            try:
                date.fromisoformat(day)
            except ValueError as error:
                if is_date_key:
                    raise ValueError("Monitor daily usage contains an invalid date.") from error
                continue
            if not isinstance(public_key, str):
                raise ValueError("Monitor daily usage contains an invalid peer key.")
            if isinstance(usage, dict) and usage.get("estimated") is True:
                raise ValueError(
                    "Estimated monitor usage cannot be used for enforcement."
                )
            fingerprint(public_key)
            upload, download = _usage_counts(usage)
            dates.add(day)
            peer_id = hashlib.sha256(public_key.encode("utf-8")).hexdigest()
            usage_by_peer.setdefault(peer_id, {})[day] = {
                "uploadBytes": upload,
                "downloadBytes": download,
            }
    return usage_by_peer, dates


def _history(
    usage_by_peer: dict[str, dict[str, dict[str, int]]],
    dates: set[str],
) -> list[dict[str, Any]]:
    days = sorted(dates)[-HISTORY_DAYS:]
    result: list[dict[str, Any]] = []
    for day in days:
        result.append({
            "date": day,
            "rxBytes": sum(
                peer_days.get(day, {}).get("uploadBytes", 0)
                for peer_days in usage_by_peer.values()
            ),
            "txBytes": sum(
                peer_days.get(day, {}).get("downloadBytes", 0)
                for peer_days in usage_by_peer.values()
            ),
        })
    return result


def build_dashboard_snapshot(document: dict[str, Any], interface_name: str) -> dict[str, Any]:
    try:
        source_peers = _snapshot_records(document["snapshot"])
        peers = [_peer_output(record) for record in source_peers]
        sampled_at = _sample_time(document["last_sample"])
        usage_by_peer, history_dates = _peer_usage_history(document["daily_usage"])
        sampled_date = datetime.fromisoformat(sampled_at).astimezone(IST).date().isoformat()
        if source_peers:
            history_dates.add(sampled_date)
        for peer, record in zip(peers, source_peers):
            peer_days = usage_by_peer.setdefault(peer["id"], {})
            peer_days[sampled_date] = {
                "uploadBytes": peer["dailyUploadBytes"],
                "downloadBytes": peer["dailyDownloadBytes"],
            }
            peer["usageHistory"] = [
                {
                    "date": day,
                    **peer_days[day],
                }
                for day in sorted(history_dates)[-HISTORY_DAYS:]
                if day in peer_days
            ]
        history = _history(usage_by_peer, history_dates)
    except (KeyError, TypeError, ValueError, OverflowError) as error:
        raise HTTPException(
            status_code=503, detail="Monitor state contains invalid telemetry."
        ) from error

    interface = {
        "name": interface_name,
        "status": "online",
        "rxBytes": sum(peer["rxBytes"] for peer in peers),
        "txBytes": sum(peer["txBytes"] for peer in peers),
        "rxBps": sum(peer["rxBps"] for peer in peers),
        "txBps": sum(peer["txBps"] for peer in peers),
    }
    return {
        "interface": interface,
        "sampledAt": sampled_at,
        "peers": peers,
        "historyStartDate": history[0]["date"] if history else None,
        "historyEndDate": history[-1]["date"] if history else None,
        "history": history,
    }


def authenticated(_: None = Depends(require_token)) -> None:
    return None


@app.get("/api/v1/snapshot", dependencies=[Depends(authenticated)])
def snapshot() -> dict[str, Any]:
    _, monitor_path, interface = settings()
    document = _read_json(monitor_path)
    return build_dashboard_snapshot(document, interface)


@app.get("/api/v1/events", dependencies=[Depends(authenticated)])
def events() -> list[dict[str, Any]]:
    return []


@app.post("/api/v1/warp", dependencies=[Depends(authenticated)])
def warp_control(payload: WarpRequest) -> dict[str, str]:
    try:
        return {"action": payload.action, "output": awg_peer_client().warp(payload.action)}
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post(
    "/api/v1/clients",
    status_code=201,
    dependencies=[Depends(authenticated)],
)
def add_client(payload: AddPeerRequest) -> dict[str, str]:
    if payload.daily_limit_bytes is not None:
        raise HTTPException(
            status_code=400,
            detail="Configure daily quotas on the account assigned to this peer.",
        )
    try:
        client = awg_peer_client()
        created = client.create(payload.label)
        if payload.upload_limit_bps is not None or payload.download_limit_bps is not None:
            if not hasattr(client, "set_limits"):
                raise HTTPException(
                    status_code=400,
                    detail="Bandwidth enforcement is not implemented by this helper.",
                )
            try:
                client.set_limits(
                    created["clientId"],
                    payload.upload_limit_bps,
                    payload.download_limit_bps,
                )
            except Exception:
                try:
                    client.revoke(created["clientId"])
                except Exception:
                    logging.exception("Could not roll back peer after limit failure.")
                raise
        return created
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/policies", dependencies=[Depends(authenticated)])
def sync_client_policies(payload: ClientPoliciesRequest) -> dict[str, Any]:
    policies = [policy.model_dump(by_alias=True) for policy in payload.policies]
    peer_ids = [policy["peerId"] for policy in policies]
    if len(peer_ids) != len(set(peer_ids)):
        raise HTTPException(status_code=400, detail="Duplicate peer policy.")
    try:
        previous = _read_policy_state()["policies"]
        _write_policy_state(policies)
        current_ids = set(peer_ids)
        client = awg_peer_client()
        try:
            for policy in policies:
                try:
                    client.set_limits(
                        policy["peerId"],
                        policy.get("uploadLimitBps"),
                        policy.get("downloadLimitBps"),
                    )
                except AWGClientNotFound:
                    continue
        except AWGProvisioningError:
            _write_policy_state(previous)
            raise
        for old_policy in previous:
            old_peer_id = old_policy.get("peerId")
            if isinstance(old_peer_id, str) and old_peer_id not in current_ids:
                try:
                    client.set_quota_block(old_peer_id, False, None)
                    client.set_monthly_quota_block(old_peer_id, False, None)
                    client.set_limits(old_peer_id, None, None)
                except AWGClientNotFound:
                    pass
        return {"synced": len(policies)}
    except (OSError, RuntimeError, AWGProvisioningError) as error:
        raise HTTPException(status_code=503, detail="Could not synchronize client policies.") from error


@app.get("/api/v1/clients", dependencies=[Depends(authenticated)])
def list_clients() -> dict[str, list[dict[str, Any]]]:
    try:
        return {"clients": awg_peer_client().list_clients()}
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/clients/{client_id}/pause", dependencies=[Depends(authenticated)])
def pause_client(client_id: str) -> dict[str, str]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().pause(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/clients/{client_id}/resume", dependencies=[Depends(authenticated)])
def resume_client(client_id: str) -> dict[str, str]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().resume(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/clients/{client_id}/block", dependencies=[Depends(authenticated)])
def block_client(client_id: str) -> dict[str, Any]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().block(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/clients/{client_id}/unblock", dependencies=[Depends(authenticated)])
def unblock_client(client_id: str) -> dict[str, Any]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().unblock(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post("/api/v1/clients/{client_id}/quota-block", dependencies=[Depends(authenticated)])
def set_client_quota_block(
    client_id: str, payload: dict[str, Any]
) -> dict[str, Any]:
    validate_client_id(client_id)
    blocked = payload.get("blocked")
    blocked_until = payload.get("blockedUntil")
    if not isinstance(blocked, bool) or (
        blocked and not isinstance(blocked_until, str)
    ) or (not blocked and blocked_until is not None):
        raise HTTPException(status_code=400, detail="Invalid quota block payload.")
    try:
        return awg_peer_client().set_quota_block(client_id, blocked, blocked_until)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.delete("/api/v1/clients/{client_id}", dependencies=[Depends(authenticated)])
def revoke_client(client_id: str) -> dict[str, str]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().revoke(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.post(
    "/api/v1/clients/{client_id}/regenerate",
    dependencies=[Depends(authenticated)],
)
def regenerate_client(client_id: str) -> dict[str, str]:
    validate_client_id(client_id)
    try:
        return awg_peer_client().regenerate(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error


@app.get("/api/v1/clients/{client_id}/config", dependencies=[Depends(authenticated)])
def download_client_config(client_id: str) -> Response:
    validate_client_id(client_id)
    client = awg_peer_client()
    try:
        clients = client.list_clients()
        label = next(
            (item["label"] for item in clients if item["clientId"] == client_id),
            "peer",
        )
        config = client.client_config(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error
    filename_stem = label if re.fullmatch(r"[A-Za-z0-9]+", label) else re.sub(
        r"[^A-Za-z0-9]", "", label
    )[:4]
    if not filename_stem:
        filename_stem = "peer"
    return Response(
        content=config,
        media_type="text/plain; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename_stem}.conf"'
        },
    )


@app.get(
    "/api/v1/clients/{client_id}/config/qr",
    dependencies=[Depends(authenticated)],
)
def download_client_qr(client_id: str) -> Response:
    validate_client_id(client_id)
    try:
        qr_svg = awg_peer_client().client_qr_svg(client_id)
    except AWGProvisioningError as error:
        raise _awg_http_error(error) from error
    return Response(
        content=qr_svg,
        media_type="image/svg+xml",
        headers={
            "Content-Disposition": f'inline; filename="lapeace-{client_id}.svg"'
        },
    )


def validate_client_id(client_id: str) -> None:
    if not re.fullmatch(r"[a-f0-9]{64}", client_id):
        raise HTTPException(status_code=400, detail="Invalid peer identifier.")


def awg_peer_client() -> AWGPeerClient:
    return AWGPeerClient()


def _awg_http_error(error: AWGProvisioningError) -> HTTPException:
    if isinstance(error, AWGClientNotFound):
        return HTTPException(status_code=404, detail=str(error))
    if isinstance(error, AWGClientConflict):
        return HTTPException(status_code=409, detail=str(error))
    return HTTPException(status_code=503, detail=str(error))


@app.middleware("http")
async def no_store_and_no_server_errors(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response
