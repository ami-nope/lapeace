export type Peer = {
  id: string;
  fingerprint: string;
  allowedIps: string[];
  status: "connected" | "idle";
  rxBytes: number;
  txBytes: number;
  rxBps: number;
  txBps: number;
  handshakeAt: number | null;
  todayBytes: number;
};

export type Snapshot = {
  interface: {
    name: string;
    status: "online" | "offline";
    rxBytes: number;
    txBytes: number;
    rxBps: number;
    txBps: number;
  };
  sampledAt: string;
  peers: Peer[];
  history: { date: string; rxBytes: number; txBytes: number }[];
};

export type PanelEvent = {
  at: string;
  message: string;
  level: "info" | "warning";
};

export type DynamicIpRecord = {
  ip: string;
  firstRegisteredAt: string;
  lastUsedAt: string;
  registrationSource: string;
  status: "active" | "expired";
};

export type DynamicSyncStatus = {
  syncedAt: string;
  status: "ok" | "degraded" | "error";
  added: number;
  removed: number;
  message: string;
};

export type DynamicSSHData = {
  currentIp: string | null;
  ipError: string | null;
  registrationStatus: "active" | "expired" | "not_registered" | "unavailable";
  lastSuccessfulRegistration: string | null;
  lastVpsSync: DynamicSyncStatus | null;
  records: DynamicIpRecord[];
};

export type UserSummary = {
  activationPending?: boolean;
  planId: import("@/lib/accounts").PlanId | null;
  emergencyQuotaBytes: number | null;
  emergencyClaimedThisMonth: boolean;
  emergencyActiveToday: boolean;
  emergencyClaimAvailable: boolean;
  sampledAt: string;
  todayUploadBytes: number;
  todayDownloadBytes: number;
  todayBytes: number;
  monthlyUploadBytes: number;
  monthlyDownloadBytes: number;
  monthlyBytes: number;
  uploadBps: number;
  downloadBps: number;
  dailyQuotaBytes: number | null;
  dailyRemainingBytes: number | null;
  monthlyQuotaBytes: number | null;
  monthlyRemainingBytes: number | null;
  estimated: boolean;
  estimatedDays: string[];
  internetAccess: "allowed" | "blocked";
  blockReasons: ("manual" | "daily_quota" | "monthly_quota" | "plan_quota")[];
  blockedUntil: string | null;
};

export type PeerOption = {
  id: string;
  fingerprint: string;
  allowedIps: string[];
};

export type ManagedPeer = {
  clientId: string;
  label: string;
  address: string;
  status: "active" | "paused";
  blocked?: boolean;
  blockReasons?: ("manual" | "daily_quota" | "monthly_quota" | "plan_quota")[];
  blockedUntil?: string | null;
  internetAccess?: "allowed" | "blocked";
};

export type AdminPeerMetadata = {
  labelsByPeerId: Record<string, string> | null;
  lifecycleByPeerId: Record<string, "active" | "paused"> | null;
  accountsByPeerId: Record<string, string[]> | null;
};

export function isManagedPeer(value: unknown): value is ManagedPeer {
  return (
    typeof value === "object" &&
    value !== null &&
    "clientId" in value &&
    typeof value.clientId === "string" &&
    /^[a-f0-9]{64}$/.test(value.clientId) &&
    "label" in value &&
    typeof value.label === "string" &&
    "address" in value &&
    typeof value.address === "string" &&
    "status" in value &&
    (value.status === "active" || value.status === "paused") &&
    (!("blocked" in value) || typeof value.blocked === "boolean") &&
    (!("blockReasons" in value) ||
      (Array.isArray(value.blockReasons) &&
        value.blockReasons.every((reason) =>
          ["manual", "daily_quota", "monthly_quota", "plan_quota"].includes(String(reason)),
        ))) &&
    (!("blockedUntil" in value) ||
      value.blockedUntil === null ||
      typeof value.blockedUntil === "string") &&
    (!("internetAccess" in value) ||
      value.internetAccess === "allowed" ||
      value.internetAccess === "blocked")
  );
}
