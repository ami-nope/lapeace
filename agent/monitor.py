"""Restart-safe AWG counter collector used by the policy and dashboard agents.

The monitor stores only observed counter deltas.  A missing sample or a
counter reset is represented conservatively; it is never converted into
estimated traffic.  Reporting code may estimate missing historical days, but
quota enforcement must consume this file's actual counters only.
"""

from __future__ import annotations

import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from typing import Any, Callable
from zoneinfo import ZoneInfo


AWG_EXECUTABLE = "/usr/bin/awg"
STATE_VERSION = 1
IST = ZoneInfo("Asia/Kolkata")
MAX_DAYS = 62
COMMAND_TIMEOUT_SECONDS = 10
Runner = Callable[..., subprocess.CompletedProcess[str]]


def _valid_key(value: str) -> str:
    try:
        decoded = base64.b64decode(value, validate=True)
    except (ValueError, base64.binascii.Error) as error:
        raise ValueError("AWG returned an invalid public key.") from error
    if len(decoded) != 32:
        raise ValueError("AWG returned an invalid public key.")
    return value


def parse_dump(output: str, sampled_at: int | None = None) -> list[dict[str, Any]]:
    """Parse ``awg show <interface> dump`` without exposing endpoints/secrets."""
    now = int(time.time()) if sampled_at is None else sampled_at
    lines = output.splitlines()
    if not lines or len(lines[0].split("\t")) < 4:
        raise ValueError("AWG returned an invalid interface dump.")
    peers: list[dict[str, Any]] = []
    for line in lines[1:]:
        fields = line.split("\t")
        if len(fields) < 8:
            raise ValueError("AWG returned an incomplete peer record.")
        public_key = _valid_key(fields[0])
        try:
            latest_handshake = int(fields[4])
            rx_bytes = int(fields[5])
            tx_bytes = int(fields[6])
        except ValueError as error:
            raise ValueError("AWG returned invalid peer counters.") from error
        if min(latest_handshake, rx_bytes, tx_bytes) < 0:
            raise ValueError("AWG returned negative peer counters.")
        ips = [item.strip() for item in fields[3].split(",") if item.strip()]
        peers.append(
            {
                "public_key": public_key,
                "ips": ips,
                "upload_bytes": rx_bytes,
                "download_bytes": tx_bytes,
                "latest_handshake": latest_handshake,
                "connected": bool(
                    latest_handshake and now - latest_handshake <= 180
                ),
                "upload_mbps": 0.0,
                "download_mbps": 0.0,
                "daily_upload_bytes": 0,
                "daily_download_bytes": 0,
            }
        )
    return peers


def _atomic_write(path: Path, document: dict[str, Any]) -> None:
    path.parent.mkdir(mode=0o750, parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
    )
    try:
        os.fchmod(descriptor, 0o640)
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            descriptor = -1
            json.dump(document, output, separators=(",", ":"), sort_keys=True)
            output.flush()
            os.fsync(output.fileno())
        os.replace(temporary, path)
        temporary = ""
    finally:
        if descriptor >= 0:
            os.close(descriptor)
        if temporary:
            try:
                os.unlink(temporary)
            except FileNotFoundError:
                pass


class UsageMonitor:
    def __init__(
        self,
        interface: str,
        state_path: Path,
        *,
        command_runner: Runner | None = None,
    ) -> None:
        if not interface or any(char in interface for char in " /\t\r\n"):
            raise ValueError("Invalid AWG interface name.")
        self.interface = interface
        self.state_path = Path(state_path)
        self.command_runner = command_runner or subprocess.run

    def _read(self) -> dict[str, Any]:
        try:
            document = json.loads(self.state_path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return {
                "version": STATE_VERSION,
                "last_sample": None,
                "peers": {},
                "daily_usage": {},
                "snapshot": {"peers": []},
            }
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
            raise RuntimeError("Monitor state is unavailable or malformed.") from error
        if (
            not isinstance(document, dict)
            or document.get("version") != STATE_VERSION
            or not isinstance(document.get("peers"), dict)
            or not isinstance(document.get("daily_usage"), dict)
            or not isinstance(document.get("snapshot"), dict)
        ):
            raise RuntimeError("Monitor state has an invalid format.")
        return document

    def _dump(self) -> str:
        try:
            result = self.command_runner(
                [AWG_EXECUTABLE, "show", self.interface, "dump"],
                check=False,
                capture_output=True,
                text=True,
                timeout=COMMAND_TIMEOUT_SECONDS,
                shell=False,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            raise RuntimeError("AWG counter collection failed.") from error
        if result.returncode != 0:
            raise RuntimeError("AWG counter collection failed.")
        return result.stdout

    def sample(self, sampled_at: datetime | None = None) -> dict[str, Any]:
        timestamp = sampled_at or datetime.now(timezone.utc)
        timestamp = timestamp.astimezone(timezone.utc)
        epoch = int(timestamp.timestamp())
        current = parse_dump(self._dump(), epoch)
        state = self._read()
        previous_sample = state.get("last_sample")
        previous_epoch = 0
        if isinstance(previous_sample, str):
            try:
                previous_epoch = int(datetime.fromisoformat(previous_sample).timestamp())
            except ValueError:
                previous_epoch = 0
        interval = max(0, epoch - previous_epoch)
        day = timestamp.astimezone(IST).date().isoformat()
        daily_usage = state["daily_usage"]
        day_usage = daily_usage.setdefault(day, {})
        previous_peers = state["peers"]
        for peer in current:
            key = peer["public_key"]
            previous = previous_peers.get(key)
            previous_rx = previous.get("rx_bytes") if isinstance(previous, dict) else None
            previous_tx = previous.get("tx_bytes") if isinstance(previous, dict) else None
            upload_delta = (
                0
                if not isinstance(previous_rx, int)
                else (
                    peer["upload_bytes"]
                    if peer["upload_bytes"] < previous_rx
                    else peer["upload_bytes"] - previous_rx
                )
            )
            download_delta = (
                0
                if not isinstance(previous_tx, int)
                else (
                    peer["download_bytes"]
                    if peer["download_bytes"] < previous_tx
                    else peer["download_bytes"] - previous_tx
                )
            )
            entry = day_usage.setdefault(
                key, {"upload_bytes": 0, "download_bytes": 0}
            )
            entry["upload_bytes"] += upload_delta
            entry["download_bytes"] += download_delta
            peer["daily_upload_bytes"] = entry["upload_bytes"]
            peer["daily_download_bytes"] = entry["download_bytes"]
            if interval:
                peer["upload_mbps"] = upload_delta * 8 / interval / 1_000_000
                peer["download_mbps"] = download_delta * 8 / interval / 1_000_000
            previous_peers[key] = {
                "rx_bytes": peer["upload_bytes"],
                "tx_bytes": peer["download_bytes"],
                "sampled_at": timestamp.isoformat(),
            }
        for old_key in list(previous_peers):
            if old_key not in {peer["public_key"] for peer in current}:
                previous_peers.pop(old_key, None)
        for old_day in sorted(daily_usage)[:-MAX_DAYS]:
            daily_usage.pop(old_day, None)
        document = {
            "version": STATE_VERSION,
            "last_sample": timestamp.isoformat(),
            "peers": previous_peers,
            "daily_usage": daily_usage,
            "snapshot": {"peers": current},
        }
        _atomic_write(self.state_path, document)
        return document


def main() -> None:
    monitor = UsageMonitor(
        os.environ.get("AWG_INTERFACE", "awg1"),
        Path(os.environ.get("MONITOR_STATE_FILE", "/opt/lapeace/data/usage.json")),
    )
    interval = max(1, int(os.environ.get("MONITOR_INTERVAL_SECONDS", "10")))
    while True:
        monitor.sample()
        time.sleep(interval)


if __name__ == "__main__":
    main()
