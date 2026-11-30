import asyncio
import base64
import hashlib
from datetime import date, datetime, time, timedelta, timezone
from types import SimpleNamespace

import pytest

import app as agent_app
from monitor import UsageMonitor


IST = timezone(timedelta(hours=5, minutes=30))


def public_key(seed: int) -> str:
    return base64.b64encode(bytes([seed]) * 32).decode("ascii")


def awg_dump(public: str, rx: int, tx: int) -> str:
    return "\t".join(["private-key", "51820", "off", ""]) + "\n" + "\t".join(
        [public, "(none)", "(none)", "10.77.88.2/32", "0", str(rx), str(tx), "off"]
    ) + "\n"


class DumpRunner:
    def __init__(self, dumps: list[str]):
        self.dumps = iter(dumps)

    def __call__(self, _command: list[str], **_kwargs):
        return SimpleNamespace(returncode=0, stdout=next(self.dumps))


class PolicyHelper:
    def __init__(self):
        self.reasons = {"manual"}
        self.calls: list[tuple[str, bool, str | None]] = []

    def set_limits(self, *_args):
        return None

    def set_quota_block(self, peer_id: str, blocked: bool, until: str | None):
        self.calls.append(("daily", blocked, until))
        if blocked:
            self.reasons.add("daily_quota")
        else:
            self.reasons.discard("daily_quota")

    def set_monthly_quota_block(self, peer_id: str, blocked: bool, until: str | None):
        self.calls.append(("monthly", blocked, until))
        if blocked:
            self.reasons.add("monthly_quota")
        else:
            self.reasons.discard("monthly_quota")

    def set_plan_quota_block(self, peer_id: str, blocked: bool):
        self.calls.append(("plan", blocked, None))
        if blocked:
            self.reasons.add("plan_quota")
        else:
            self.reasons.discard("plan_quota")


def policy(peer_id: str, baseline_date: str, *, daily=25, monthly=None, plan=None):
    return {
        "peerId": peer_id,
        "dailyQuotaBytes": daily,
        "monthlyQuotaBytes": monthly,
        "planQuotaBytes": plan,
        "planBaselineUploadBytes": 0,
        "planBaselineDownloadBytes": 0,
        "planBaselineDate": baseline_date,
        "uploadLimitBps": None,
        "downloadLimitBps": None,
        "dailyBaselineUploadBytes": 10,
        "dailyBaselineDownloadBytes": 0,
        "dailyBaselineDate": baseline_date,
        "monthlyBaselineUploadBytes": 0,
        "monthlyBaselineDownloadBytes": 0,
        "monthlyBaselineDate": baseline_date,
    }


@pytest.mark.parametrize("baseline_date", ["2026-11-30", "2026-11-29"])
def test_actual_monitor_deltas_enforce_daily_and_clear_only_daily(monkeypatch, tmp_path, baseline_date):
    public = public_key(7)
    peer_id = hashlib.sha256(public.encode()).hexdigest()
    state_path = tmp_path / "usage.json"
    policy_path = tmp_path / "policies.json"
    first = datetime(2026, 11, 29, 18, 30, tzinfo=timezone.utc)
    second = first + timedelta(seconds=10)
    next_day = datetime(2026, 11, 30, 18, 30, 10, tzinfo=timezone.utc)
    monitor = UsageMonitor(
        "awg1",
        state_path,
        command_runner=DumpRunner([awg_dump(public, 100, 100), awg_dump(public, 140, 100), awg_dump(public, 140, 100)]),
    )
    monitor.sample(sampled_at=first)
    monitor.sample(sampled_at=second)
    monkeypatch.setenv("MONITOR_STATE_FILE", str(state_path))
    monkeypatch.setenv("CLIENT_POLICY_STATE_FILE", str(policy_path))
    agent_app._write_policy_state([policy(peer_id, baseline_date)])
    helper = PolicyHelper()
    monkeypatch.setattr(agent_app, "awg_peer_client", lambda: helper)

    asyncio.run(agent_app.evaluate_quota_policies(now=second))
    daily_blocks = [call for call in helper.calls if call[0] == "daily"]
    assert daily_blocks[-1] == (
        "daily",
        True,
        datetime.combine(date(2026, 12, 1), time.min, tzinfo=IST).isoformat(),
    )
    assert helper.reasons == {"manual", "daily_quota"}

    monitor.sample(sampled_at=next_day)
    asyncio.run(agent_app.evaluate_quota_policies(now=next_day))
    assert [call for call in helper.calls if call[0] == "daily"][-1] == ("daily", False, None)
    assert helper.reasons == {"manual"}


def test_missing_telemetry_never_estimates_a_monthly_block(monkeypatch, tmp_path):
    public = public_key(8)
    peer_id = hashlib.sha256(public.encode()).hexdigest()
    state_path = tmp_path / "usage.json"
    policy_path = tmp_path / "policies.json"
    first = datetime(2026, 11, 29, 18, 30, tzinfo=timezone.utc)
    second = first + timedelta(seconds=10)
    monitor = UsageMonitor(
        "awg1",
        state_path,
        command_runner=DumpRunner([
            awg_dump(public, 100, 100),
            awg_dump(public, 140, 100),
        ]),
    )
    monitor.sample(sampled_at=first)
    monitor.sample(sampled_at=second)
    monkeypatch.setenv("MONITOR_STATE_FILE", str(state_path))
    monkeypatch.setenv("CLIENT_POLICY_STATE_FILE", str(policy_path))
    agent_app._write_policy_state([policy(peer_id, "2026-11-29", daily=None, monthly=1)])
    helper = PolicyHelper()
    monkeypatch.setattr(agent_app, "awg_peer_client", lambda: helper)

    asyncio.run(agent_app.evaluate_quota_policies(now=second))
    assert not [call for call in helper.calls if call[0] == "monthly" and call[1]]
    assert helper.reasons == {"manual"}


def test_actual_monitor_deltas_enforce_monthly_quota(monkeypatch, tmp_path):
    public = public_key(9)
    peer_id = hashlib.sha256(public.encode()).hexdigest()
    state_path = tmp_path / "usage.json"
    policy_path = tmp_path / "policies.json"
    first = datetime(2026, 11, 29, 18, 30, tzinfo=timezone.utc)
    second = first + timedelta(seconds=10)
    monitor = UsageMonitor(
        "awg1",
        state_path,
        command_runner=DumpRunner([
            awg_dump(public, 100, 100),
            awg_dump(public, 140, 100),
        ]),
    )
    monitor.sample(sampled_at=first)
    monitor.sample(sampled_at=second)
    monkeypatch.setenv("MONITOR_STATE_FILE", str(state_path))
    monkeypatch.setenv("CLIENT_POLICY_STATE_FILE", str(policy_path))
    agent_app._write_policy_state([
        policy(peer_id, "2026-11-30", daily=None, monthly=25),
    ])
    helper = PolicyHelper()
    monkeypatch.setattr(agent_app, "awg_peer_client", lambda: helper)

    asyncio.run(agent_app.evaluate_quota_policies(now=second))
    assert [call for call in helper.calls if call[0] == "monthly"][-1] == (
        "monthly",
        True,
        "2026-11",
    )
    assert helper.reasons == {"manual", "monthly_quota"}


def test_actual_monitor_deltas_enforce_one_time_plan_quota(monkeypatch, tmp_path):
    public = public_key(10)
    peer_id = hashlib.sha256(public.encode()).hexdigest()
    state_path = tmp_path / "usage.json"
    policy_path = tmp_path / "policies.json"
    first = datetime(2026, 11, 29, 18, 30, tzinfo=timezone.utc)
    second = first + timedelta(seconds=10)
    monitor = UsageMonitor(
        "awg1",
        state_path,
        command_runner=DumpRunner([
            awg_dump(public, 100, 100),
            awg_dump(public, 140, 100),
        ]),
    )
    monitor.sample(sampled_at=first)
    monitor.sample(sampled_at=second)
    monkeypatch.setenv("MONITOR_STATE_FILE", str(state_path))
    monkeypatch.setenv("CLIENT_POLICY_STATE_FILE", str(policy_path))
    agent_app._write_policy_state([
        policy(peer_id, "2026-11-30", daily=None, monthly=None, plan=25),
    ])
    helper = PolicyHelper()
    monkeypatch.setattr(agent_app, "awg_peer_client", lambda: helper)

    asyncio.run(agent_app.evaluate_quota_policies(now=second))
    assert [call for call in helper.calls if call[0] == "plan"][-1] == (
        "plan",
        True,
        None,
    )
    assert helper.reasons == {"manual", "plan_quota"}
