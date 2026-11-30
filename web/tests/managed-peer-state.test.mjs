import assert from "node:assert/strict";
import test from "node:test";

const {
  formatRestrictionExpiry,
  parseManagedPeerPayload,
  refreshManagedPeerState,
  userRestrictionLabel,
} = await import("../lib/managed-peer-state.ts");

const peerId = "a".repeat(64);
const allowed = {
  clientId: peerId,
  label: "Test peer",
  address: "10.77.88.2/32",
  status: "active",
  internetAccess: "allowed",
  blockReasons: [],
  blockedUntil: null,
};

test("managed peer refresh exposes quota status without an account refresh", async () => {
  const blocked = {
    ...allowed,
    internetAccess: "blocked",
    blockReasons: ["daily_quota"],
    blockedUntil: "2026-12-01T00:00:00+05:30",
  };
  const result = await refreshManagedPeerState(
    async () => ({ clients: [blocked] }),
    [allowed],
  );
  assert.deepEqual(result.peers, [blocked]);
  assert.equal(result.error, "");
  assert.equal(userRestrictionLabel(blocked.internetAccess, blocked.blockReasons), "DAILY QUOTA REACHED");
});

test("manual, multiple, and expiry presentations are deterministic", () => {
  assert.equal(userRestrictionLabel("blocked", ["manual"]), "MANUALLY BLOCKED");
  assert.equal(
    userRestrictionLabel("blocked", ["manual", "monthly_quota"]),
    "MULTIPLE RESTRICTIONS",
  );
  assert.match(formatRestrictionExpiry("2026-12-01T00:00:00Z"), /IST$/);
  assert.equal(formatRestrictionExpiry("not-a-date"), "");
});

test("a failed refresh preserves the last valid managed-peer state", async () => {
  const previous = [{ ...allowed, internetAccess: "blocked", blockReasons: ["manual"] }];
  const result = await refreshManagedPeerState(
    async () => {
      throw new Error("temporary agent failure");
    },
    previous,
  );
  assert.strictEqual(result.peers, previous);
  assert.equal(result.error, "temporary agent failure");
});

test("invalid peer payloads are rejected", () => {
  assert.throws(() => parseManagedPeerPayload({ clients: [{ clientId: "wrong" }] }));
});

test("user policy presentation contains no admin peer identity", () => {
  const presentation = {
    label: userRestrictionLabel("blocked", ["daily_quota"]),
    expiry: formatRestrictionExpiry("2026-12-01T00:00:00Z"),
  };
  assert.deepEqual(Object.keys(presentation).sort(), ["expiry", "label"]);
  assert.equal("clientId" in presentation, false);
});
