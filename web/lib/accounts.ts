export type AccountStatus = "active" | "suspended";
export type PlanId = "ignite" | "spark" | "blaze" | "nova" | "orbit" | "zenith";

export type AccessWindow = {
  start: string;
  end: string;
  timeZone: string;
};

export type PortalAccount = {
  id: string;
  username: string;
  peerId: string | null;
  planId: PlanId | null;
  note: string;
  status: AccountStatus;
  dailyQuotaBytes: number | null;
  monthlyQuotaBytes: number | null;
  planQuotaBytes: number | null;
  emergencyQuotaBytes: number | null;
  emergencyClaimedMonth: string | null;
  emergencyClaimedDate: string | null;
  uploadLimitMbps: number | null;
  downloadLimitMbps: number | null;
  maxConcurrentConnections: number | null;
  accessWindow: AccessWindow | null;
  createdAt: string;
  updatedAt: string;
};

export type AuditRecord = {
  id: string;
  at: string;
  action: string;
  subject: string;
};
