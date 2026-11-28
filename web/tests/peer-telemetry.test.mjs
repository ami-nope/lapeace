import test from "node:test";
import assert from "node:assert/strict";
import { calculatePeerRates } from "../lib/peer-telemetry.ts";

test("calculates upload and download averages from telemetry counter deltas", () => {
  const rates = calculatePeerRates(
    {
      sampledAt: "2026-11-28T10:00:00Z",
      peers: [{ id: "peer-a", rxBytes: 1200, txBytes: 5000 }],
    },
    {
      sampledAt: "2026-11-28T10:00:10Z",
      peers: [{ id: "peer-a", rxBytes: 2200, txBytes: 7000 }],
    },
  );

  assert.deepEqual(rates["peer-a"], {
    rxBps: 100,
    txBps: 200,
    intervalSeconds: 10,
    sampledAt: "2026-11-28T10:00:10Z",
  });
});

test("does not report a rate without a comparable sample or after a counter reset", () => {
  const current = {
    sampledAt: "2026-11-28T10:00:10Z",
    peers: [{ id: "peer-a", rxBytes: 10, txBytes: 7000 }],
  };

  assert.deepEqual(calculatePeerRates(null, current), {});
  assert.deepEqual(
    calculatePeerRates(
      {
        sampledAt: "2026-11-28T10:00:00Z",
        peers: [{ id: "peer-a", rxBytes: 1200, txBytes: 5000 }],
      },
      current,
    ),
    {},
  );
});
