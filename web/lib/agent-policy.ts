export type AgentPeerPolicy = {
  internetAccess: "allowed" | "blocked";
  blockReasons: ("manual" | "daily_quota" | "monthly_quota" | "plan_quota")[];
  blockedUntil: string | null;
};

const BLOCK_REASONS = new Set(["manual", "daily_quota", "monthly_quota", "plan_quota"]);

function isIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  );
}

export function projectAgentPeerPolicy(
  payload: unknown,
  peerId: string,
): AgentPeerPolicy {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("clients" in payload) ||
    !Array.isArray(payload.clients)
  ) {
    throw new Error("The VPS agent returned invalid peer policy data.");
  }

  const client = payload.clients.find(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      "clientId" in item &&
      item.clientId === peerId,
  );
  if (typeof client !== "object" || client === null) {
    throw new Error("Policy status for the assigned VPN peer is unavailable.");
  }
  const record = client as Record<string, unknown>;
  const internetAccess = record.internetAccess;
  const blockReasons = record.blockReasons;
  const blockedUntil = record.blockedUntil;
  if (
    (internetAccess !== "allowed" && internetAccess !== "blocked") ||
    !Array.isArray(blockReasons) ||
    !blockReasons.every(
      (reason) => typeof reason === "string" && BLOCK_REASONS.has(reason),
    ) ||
    (internetAccess === "blocked") !== (blockReasons.length > 0) ||
    (blockedUntil !== null && !isIsoTimestamp(blockedUntil))
  ) {
    throw new Error("The VPS agent returned invalid peer policy data.");
  }

  return {
    internetAccess,
    blockReasons: [...blockReasons] as AgentPeerPolicy["blockReasons"],
    blockedUntil,
  };
}
