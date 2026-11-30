import assert from "node:assert/strict";
import test from "node:test";

const { projectAgentPeerPolicy } = await import("../lib/agent-policy.ts");

const peerId = "b".repeat(64);
const upstreamClient = {
  clientId: peerId,
  label: "Admin-only label",
  address: "10.77.88.9/32",
  status: "paused",
  uploadLimitBps: 1234,
  downloadLimitBps: 5678,
  internetAccess: "blocked",
  blockReasons: ["manual", "daily_quota"],
  blockedUntil: "2026-12-01T00:00:00+05:30",
};

test("policy projection excludes admin peer metadata from the user response contract", () => {
  const usage = { todayBytes: 42 };
  const policy = projectAgentPeerPolicy({ clients: [upstreamClient] }, peerId);
  const userResponse = { ...usage, ...policy };

  assert.deepEqual(userResponse, {
    todayBytes: 42,
    internetAccess: "blocked",
    blockReasons: ["manual", "daily_quota"],
    blockedUntil: "2026-12-01T00:00:00+05:30",
  });
  for (const forbidden of [
    "clientId",
    "label",
    "address",
    "status",
    "uploadLimitBps",
    "downloadLimitBps",
  ]) {
    assert.equal(forbidden in userResponse, false, `${forbidden} leaked`);
  }
});

test("malformed policy responses are rejected", () => {
  assert.throws(() => projectAgentPeerPolicy({ clients: [] }, peerId));
  assert.throws(() =>
    projectAgentPeerPolicy(
      { clients: [{ ...upstreamClient, blockReasons: ["unknown"] }] },
      peerId,
    ),
  );
  assert.throws(() =>
    projectAgentPeerPolicy(
      { clients: [{ ...upstreamClient, blockedUntil: "not-a-timestamp" }] },
      peerId,
    ),
  );
  assert.throws(() =>
    projectAgentPeerPolicy(
      { clients: [{ ...upstreamClient, internetAccess: "maybe" }] },
      peerId,
    ),
  );
});
