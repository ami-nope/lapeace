import base64
from datetime import datetime, timezone
import subprocess

from monitor import UsageMonitor, parse_dump


def key(seed: int) -> str:
    return base64.b64encode(bytes([seed]) * 32).decode("ascii")


def dump(public: str, rx: int, tx: int) -> str:
    return "\t".join([key(1), "51820", "off", ""]) + "\n" + "\t".join(
        [public, "(none)", "(none)", "10.77.88.2/32", "0", str(rx), str(tx), "off"]
    ) + "\n"


def test_monitor_preserves_actual_deltas_across_restart_and_resets(tmp_path):
    outputs = iter([dump(key(2), 100, 200), dump(key(2), 160, 260), dump(key(2), 10, 20)])

    def runner(arguments, **kwargs):
        return subprocess.CompletedProcess(arguments, 0, next(outputs), "")

    path = tmp_path / "usage.json"
    first = UsageMonitor("awg1", path, command_runner=runner)
    first.sample(datetime(2026, 11, 30, 0, 0, tzinfo=timezone.utc))
    second = UsageMonitor("awg1", path, command_runner=runner)
    document = second.sample(datetime(2026, 11, 30, 0, 0, 10, tzinfo=timezone.utc))
    assert document["daily_usage"]["2026-11-30"][key(2)] == {
        "upload_bytes": 60,
        "download_bytes": 60,
    }
    document = second.sample(datetime(2026, 11, 30, 0, 0, 20, tzinfo=timezone.utc))
    assert document["daily_usage"]["2026-11-30"][key(2)] == {
        "upload_bytes": 70,
        "download_bytes": 80,
    }


def test_monitor_rejects_invalid_dump():
    try:
        parse_dump("bad")
    except ValueError:
        return
    raise AssertionError("invalid AWG output was accepted")
