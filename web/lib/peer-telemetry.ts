export type PeerCounterSample = {
  id: string;
  rxBytes: number;
  txBytes: number;
};

export type PeerTelemetrySample = {
  sampledAt: string;
  peers: PeerCounterSample[];
};

export type PeerRate = {
  rxBps: number;
  txBps: number;
  intervalSeconds: number;
  sampledAt: string;
};

export function calculatePeerRates(
  previous: PeerTelemetrySample | null,
  current: PeerTelemetrySample,
): Record<string, PeerRate> {
  if (!previous) return {};

  const previousAt = Date.parse(previous.sampledAt);
  const currentAt = Date.parse(current.sampledAt);
  const intervalSeconds = (currentAt - previousAt) / 1000;
  if (
    !Number.isFinite(previousAt) ||
    !Number.isFinite(currentAt) ||
    intervalSeconds <= 0
  ) {
    return {};
  }

  const previousPeers = new Map(previous.peers.map((peer) => [peer.id, peer]));
  const rates: Record<string, PeerRate> = {};

  for (const peer of current.peers) {
    const before = previousPeers.get(peer.id);
    if (
      !before ||
      !Number.isFinite(before.rxBytes) ||
      !Number.isFinite(before.txBytes) ||
      !Number.isFinite(peer.rxBytes) ||
      !Number.isFinite(peer.txBytes) ||
      peer.rxBytes < before.rxBytes ||
      peer.txBytes < before.txBytes
    ) {
      continue;
    }

    rates[peer.id] = {
      rxBps: (peer.rxBytes - before.rxBytes) / intervalSeconds,
      txBps: (peer.txBytes - before.txBytes) / intervalSeconds,
      intervalSeconds,
      sampledAt: current.sampledAt,
    };
  }

  return rates;
}
