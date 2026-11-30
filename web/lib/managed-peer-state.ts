import type { ManagedPeer } from "@/components/admin/types";

export type ManagedPeerPayload = { clients?: unknown };

export type ManagedPeerRefreshState = {
  peers: ManagedPeer[];
  error: string;
};

function isManagedPeerValue(value: unknown): value is ManagedPeer {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.clientId === "string" &&
    /^[a-f0-9]{64}$/.test(record.clientId) &&
    typeof record.label === "string" &&
    typeof record.address === "string" &&
    (record.status === "active" || record.status === "paused") &&
    (record.blocked === undefined || typeof record.blocked === "boolean") &&
    (record.blockReasons === undefined ||
      (Array.isArray(record.blockReasons) &&
        record.blockReasons.every((reason) =>
          ["manual", "daily_quota", "monthly_quota", "plan_quota"].includes(String(reason)),
        ))) &&
    (record.blockedUntil === undefined ||
      record.blockedUntil === null ||
      typeof record.blockedUntil === "string") &&
    (record.internetAccess === undefined ||
      record.internetAccess === "allowed" ||
      record.internetAccess === "blocked")
  );
}

export function parseManagedPeerPayload(value: unknown): ManagedPeer[] {
  if (
    typeof value !== "object" ||
    value === null ||
    !("clients" in value) ||
    !Array.isArray(value.clients) ||
    !value.clients.every(isManagedPeerValue)
  ) {
    throw new Error("The agent returned invalid managed peer data.");
  }
  return value.clients;
}

export async function refreshManagedPeerState(
  fetcher: () => Promise<unknown>,
  previous: ManagedPeer[],
): Promise<ManagedPeerRefreshState> {
  try {
    return { peers: parseManagedPeerPayload(await fetcher()), error: "" };
  } catch (error) {
    return {
      peers: previous,
      error: error instanceof Error
        ? error.message
        : "Managed peer service unavailable.",
    };
  }
}

export function restrictionLabel(peer: ManagedPeer): string {
  return userRestrictionLabel(peer.internetAccess ?? "allowed", peer.blockReasons);
}

export function userRestrictionLabel(
  internetAccess: "allowed" | "blocked",
  blockReasons: ("manual" | "daily_quota" | "monthly_quota" | "plan_quota")[] | undefined,
): string {
  const reasons = blockReasons ?? [];
  if (internetAccess !== "blocked" && reasons.length === 0) {
    return "INTERNET ACCESS ALLOWED";
  }
  if (reasons.length > 1) return "MULTIPLE RESTRICTIONS";
  if (reasons[0] === "manual") return "MANUALLY BLOCKED";
  if (reasons[0] === "daily_quota") return "DAILY QUOTA REACHED";
  if (reasons[0] === "monthly_quota") return "MONTHLY QUOTA REACHED";
  if (reasons[0] === "plan_quota") return "PLAN DATA USED";
  return "INTERNET ACCESS BLOCKED";
}

export function formatRestrictionExpiry(value: string | null | undefined): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(parsed)} IST`;
}
