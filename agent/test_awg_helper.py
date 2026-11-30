import json
import socket
import struct
from types import SimpleNamespace

import pytest

import awg_provisioning as provisioning
from awg_helper import AWGPeerManager, AWGProvisioningError, WARP_EXECUTABLE, _dispatch, _handle_connection


class StubManager:
    def list_clients(self):
        return [
            {
                "clientId": "a" * 64,
                "label": "phone",
                "address": "10.66.67.3/32",
                "status": "active",
            }
        ]

    def create(self, label):
        return {"clientId": "a" * 64, "label": label}

    def set_manual_block(self, client_id, blocked):
        return {"clientId": client_id, "blocked": blocked}

    def set_daily_quota_block(self, client_id, blocked, blocked_until):
        return {
            "clientId": client_id,
            "blocked": blocked,
            "blockedUntil": blocked_until,
        }

    def warp(self, action):
        return f"warp {action} output"


def test_helper_allows_only_explicit_operations_and_fields():
    manager = StubManager()

    assert _dispatch(manager, {"operation": "list"})[0]["address"] == "10.66.67.3/32"
    assert _dispatch(manager, {"operation": "create", "label": "phone"})["label"] == "phone"
    with pytest.raises(AWGProvisioningError, match="Unsupported"):
        _dispatch(manager, {"operation": "exec", "command": "id"})
    with pytest.raises(AWGProvisioningError, match="fields"):
        _dispatch(manager, {"operation": "list", "path": "/etc/shadow"})
    with pytest.raises(AWGProvisioningError, match="fields"):
        _dispatch(
            manager,
            {
                "operation": "create",
                "label": "phone",
                "publicKey": "attacker-controlled",
                "address": "10.66.67.4/32",
            },
        )


def test_helper_validates_client_id_and_label_before_dispatch():
    manager = StubManager()

    with pytest.raises(AWGProvisioningError, match="label"):
        _dispatch(manager, {"operation": "create", "label": "bad/label"})
    with pytest.raises(AWGProvisioningError, match="identifier"):
        _dispatch(manager, {"operation": "pause", "clientId": "../../etc/passwd"})


def test_helper_rejects_connections_from_other_uids(monkeypatch):
    monkeypatch.setattr(socket, "SO_PEERCRED", 17, raising=False)

    class Connection:
        def getsockopt(self, level, option, size):
            assert level == socket.SOL_SOCKET
            assert option == socket.SO_PEERCRED
            assert size == struct.calcsize("3i")
            return struct.pack("3i", 10, 2001, 2001)

        def recv(self, _size):
            raise AssertionError("Unauthorized peers must not send requests.")

        def sendall(self, _data):
            raise AssertionError("Unauthorized peers must not receive responses.")

    _handle_connection(Connection(), StubManager(), allowed_uid=2000)


def test_helper_returns_validation_error_for_authorized_invalid_operation(monkeypatch):
    monkeypatch.setattr(socket, "SO_PEERCRED", 17, raising=False)

    class Connection:
        response = None

        def getsockopt(self, _level, _option, _size):
            return struct.pack("3i", 10, 2000, 2000)

        def recv(self, _size):
            return b'{"operation":"exec","command":"id"}\n'

        def sendall(self, value):
            self.response = json.loads(value)

    connection = Connection()
    _handle_connection(connection, StubManager(), allowed_uid=2000)

    assert connection.response == {
        "ok": False,
        "code": "error",
        "error": "Unsupported helper operation.",
    }


def test_unprivileged_client_uses_fixed_unix_stream_and_allowlisted_request(monkeypatch):
    monkeypatch.setattr(socket, "AF_UNIX", 1, raising=False)
    sent = {}
    response = json.dumps(
        {"ok": True, "result": [{"clientId": "a" * 64, "label": "phone",
                                 "address": "10.66.67.3/32", "status": "active"}]}
    ).encode() + b"\n"

    class Connection:
        def settimeout(self, timeout):
            assert timeout == provisioning.HELPER_TIMEOUT_SECONDS

        def connect(self, path):
            assert path == provisioning.HELPER_SOCKET_PATH

        def sendall(self, data):
            sent["request"] = json.loads(data)

        def recv(self, _size):
            nonlocal response
            data, response = response, b""
            return data

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

    def socket_factory(family, kind):
        assert family == socket.AF_UNIX
        assert kind == socket.SOCK_STREAM
        return Connection()

    monkeypatch.setattr(provisioning.socket, "socket", socket_factory)

    clients = provisioning.AWGPeerClient().list_clients()

    assert clients[0]["address"] == "10.66.67.3/32"
    assert sent["request"] == {"operation": "list"}



def test_helper_dispatches_only_explicit_internet_block_operations():
    manager = StubManager()
    client_id = "a" * 64

    assert _dispatch(manager, {"operation": "block", "clientId": client_id})[
        "blocked"
    ] is True
    assert _dispatch(manager, {"operation": "unblock", "clientId": client_id})[
        "blocked"
    ] is False
    assert _dispatch(
        manager,
        {
            "operation": "set_quota_block",
            "clientId": client_id,
            "blocked": True,
            "blockedUntil": "2026-11-30T00:00:00+05:30",
        },
    )["blockedUntil"] == "2026-11-30T00:00:00+05:30"

    with pytest.raises(AWGProvisioningError, match="fields"):
        _dispatch(
            manager,
            {"operation": "block", "clientId": client_id, "blocked": True},
        )


def test_helper_allows_only_fixed_warp_actions():
    manager = StubManager()

    assert _dispatch(manager, {"operation": "warp", "action": "status"}) == "warp status output"
    for action in ("restart", "on", "off"):
        assert _dispatch(manager, {"operation": "warp", "action": action}) == f"warp {action} output"
    with pytest.raises(AWGProvisioningError, match="Unsupported WARP"):
        _dispatch(manager, {"operation": "warp", "action": "sh -c id"})
    with pytest.raises(AWGProvisioningError, match="fields"):
        _dispatch(manager, {"operation": "warp", "action": "status", "command": "id"})


def test_manager_runs_only_the_fixed_warp_executable():
    manager = AWGPeerManager.__new__(AWGPeerManager)
    calls = []

    def runner(command, **kwargs):
        calls.append((command, kwargs))
        return SimpleNamespace(returncode=0, stdout="status output\n", stderr="")

    manager.command_runner = runner
    assert manager.warp("status") == "status output"
    assert calls[0][0] == [WARP_EXECUTABLE, "status"]
    assert calls[0][1]["shell"] is False
