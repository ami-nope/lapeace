"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { AuditRecord, PortalAccount } from "@/lib/accounts";
import type { AccountUsage } from "@/lib/usage-accounting";
import { calculatePeerRates, type PeerRate } from "@/lib/peer-telemetry";
import {
  type AdminPeerMetadata,
  type DynamicSSHData,
  type ManagedPeer,
  type PanelEvent,
  type PeerOption,
  type Snapshot,
} from "@/components/admin/types";
import { refreshManagedPeerState } from "@/lib/managed-peer-state";

export type AuditResult = {
  events: AuditRecord[];
  retentionDays: number;
  failedLoginCount: number;
};

type AdminDashboardContextValue = {
  snapshot: Snapshot | null;
  events: PanelEvent[];
  dynamicSsh: DynamicSSHData | null;
  peerRates: Record<string, PeerRate>;
  accounts: PortalAccount[];
  accountUsage: Record<string, AccountUsage>;
  managedPeers: ManagedPeer[];
  audit: AuditResult | null;
  adminPeerMetadata: AdminPeerMetadata;
  accountPeers: PeerOption[];
  error: string;
  dynamicError: string;
  dynamicNotice: string;
  accountsError: string;
  peerError: string;
  manualPublicIp: string;
  setManualPublicIp: (value: string) => void;
  lastUpdated: string;
  refreshing: boolean;
  registeringIp: boolean;
  refreshTelemetry: () => Promise<void>;
  refreshManagedPeers: () => Promise<void>;
  refreshAccounts: () => Promise<void>;
  refreshAll: () => Promise<void>;
  registerCurrentIp: () => Promise<void>;
  logout: () => Promise<void>;
};

const AdminDashboardContext = createContext<AdminDashboardContextValue | null>(
  null,
);

export function AdminDashboardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [events, setEvents] = useState<PanelEvent[]>([]);
  const [dynamicSsh, setDynamicSsh] = useState<DynamicSSHData | null>(null);
  const [peerRates, setPeerRates] = useState<Record<string, PeerRate>>({});
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [accountUsage, setAccountUsage] = useState<Record<string, AccountUsage>>({});
  const [managedPeers, setManagedPeers] = useState<ManagedPeer[]>([]);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [adminPeerMetadata, setAdminPeerMetadata] =
    useState<AdminPeerMetadata>({
      labelsByPeerId: null,
      lifecycleByPeerId: null,
      accountsByPeerId: null,
    });
  const [error, setError] = useState("");
  const [dynamicError, setDynamicError] = useState("");
  const [dynamicNotice, setDynamicNotice] = useState("");
  const [accountsError, setAccountsError] = useState("");
  const [peerError, setPeerError] = useState("");
  const [manualPublicIp, setManualPublicIp] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [registeringIp, setRegisteringIp] = useState(false);
  const previousSnapshot = useRef<Snapshot | null>(null);
  const managedPeersRef = useRef<ManagedPeer[]>([]);

  const refreshTelemetry = useCallback(async () => {
    setRefreshing(true);
    try {
      const [snapshotResponse, eventsResponse, dynamicResponse] =
        await Promise.all([
          fetch("/api/panel/snapshot", { cache: "no-store" }),
          fetch("/api/panel/events", { cache: "no-store" }),
          fetch("/api/dynamic-ssh", { cache: "no-store" }).catch(() => null),
        ]);
      if (snapshotResponse.status === 401 || dynamicResponse?.status === 401) {
        router.replace("/login");
        return;
      }
      if (dynamicResponse?.ok) {
        setDynamicSsh((await dynamicResponse.json()) as DynamicSSHData);
        setDynamicError("");
      } else {
        setDynamicError("Dynamic SSH registry is unavailable.");
      }
      if (!snapshotResponse.ok) {
        const result = (await snapshotResponse.json()) as { error?: string };
        setError(
          result.error ?? `Agent returned HTTP ${snapshotResponse.status}.`,
        );
        setSnapshot(null);
        setPeerRates({});
        previousSnapshot.current = null;
        return;
      }
      const data = (await snapshotResponse.json()) as Snapshot;
      const previous = previousSnapshot.current;
      const previousAt = previous ? Date.parse(previous.sampledAt) : Number.NaN;
      const currentAt = Date.parse(data.sampledAt);
      if (!previous || !Number.isFinite(previousAt) || currentAt <= previousAt) {
        setPeerRates({});
      } else {
        setPeerRates(calculatePeerRates(previous, data));
      }
      previousSnapshot.current = data;
      setSnapshot(data);
      setLastUpdated(new Date().toLocaleTimeString());
      setError("");
      if (eventsResponse.ok) {
        setEvents((await eventsResponse.json()) as PanelEvent[]);
      }
    } catch {
      setSnapshot(null);
      setPeerRates({});
      previousSnapshot.current = null;
      setError(
        "VPS agent unreachable. Check the authenticated agent connection.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [router]);

  const refreshManagedPeers = useCallback(async () => {
    const state = await refreshManagedPeerState(async () => {
      const response = await fetch("/api/panel/clients", {
        cache: "no-store",
      });
      if (response.status === 401) {
        throw new Error("Authentication required.");
      }
      if (!response.ok) {
        const result = (await response.json()) as {
          error?: string;
          detail?: string;
        };
        throw new Error(
          result.error ?? result.detail ?? "Could not load managed peers.",
        );
      }
      return response.json();
    }, managedPeersRef.current);

    if (state.error) {
      setPeerError(state.error);
      if (state.error === "Authentication required.") router.replace("/login");
      return;
    }
    managedPeersRef.current = state.peers;
    setManagedPeers(state.peers);
    const labelsByPeerId = Object.fromEntries(
      state.peers.map((peer) => [peer.clientId, peer.label]),
    );
    const lifecycleByPeerId = Object.fromEntries(
      state.peers.map((peer) => [peer.clientId, peer.status]),
    );
    setAdminPeerMetadata((previous) => ({
      ...previous,
      labelsByPeerId,
      lifecycleByPeerId,
    }));
    setPeerError("");
  }, [router]);

  const refreshAccounts = useCallback(async () => {
    try {
      const [accountsResponse, auditResponse] = await Promise.all([
        fetch("/api/accounts", { cache: "no-store" }),
        fetch("/api/accounts/audit", { cache: "no-store" }),
      ]);
      if (accountsResponse.status === 401) {
        router.replace("/login");
        return;
      }
      if (!accountsResponse.ok) {
        const result = (await accountsResponse.json()) as { error?: string };
        throw new Error(result.error ?? "Could not load accounts.");
      }
      const accountResult = (await accountsResponse.json()) as {
        accounts: PortalAccount[];
      };
      setAccounts(accountResult.accounts);
      const usageEntries = await Promise.all(
        accountResult.accounts.map(async (account) => {
          try {
            const response = await fetch(`/api/accounts/${account.id}/usage`, {
              cache: "no-store",
            });
            if (!response.ok) return null;
            return [account.id, (await response.json()) as AccountUsage] as const;
          } catch {
            return null;
          }
        }),
      );
      setAccountUsage(
        Object.fromEntries(usageEntries.filter((entry): entry is readonly [string, AccountUsage] => entry !== null)),
      );
      const accountsByPeerId: Record<string, string[]> = {};
      for (const account of accountResult.accounts) {
        if (!account.peerId) continue;
        accountsByPeerId[account.peerId] ??= [];
        accountsByPeerId[account.peerId].push(
          `${account.username} (${account.status.toUpperCase()})`,
        );
      }
      setAdminPeerMetadata((previous) => ({
        ...previous,
        accountsByPeerId,
      }));
      if (auditResponse.ok) {
        setAudit((await auditResponse.json()) as AuditResult);
      }
      setAccountsError("");
      try {
        const policyResponse = await fetch("/api/panel/policies", {
          method: "POST",
          cache: "no-store",
        });
        if (!policyResponse.ok) {
          const result = (await policyResponse.json()) as { error?: string };
          setAccountsError(
            result.error ?? "Daily quota policies could not be synchronized.",
          );
        }
      } catch {
        setAccountsError("Daily quota policies could not be synchronized.");
      }
    } catch (caught) {
      setAccountsError(
        caught instanceof Error
          ? caught.message
          : "Account service unavailable.",
      );
    }
  }, [router]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      refreshTelemetry(),
      refreshAccounts(),
      refreshManagedPeers(),
    ]);
  }, [refreshTelemetry, refreshAccounts, refreshManagedPeers]);

  const registerCurrentIp = useCallback(async () => {
    setRegisteringIp(true);
    setDynamicError("");
    setDynamicNotice("");
    const manualIp = dynamicSsh?.currentIp ? "" : manualPublicIp.trim();
    try {
      const response = await fetch("/api/dynamic-ssh/register", {
        method: "POST",
        ...(manualIp
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ip: manualIp }),
            }
          : {}),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setDynamicError(result.error ?? "IP registration failed.");
        return;
      }
      const statusResponse = await fetch("/api/dynamic-ssh", {
        cache: "no-store",
      });
      if (statusResponse.status === 401) {
        router.replace("/login");
        return;
      }
      if (!statusResponse.ok) {
        setDynamicError("IP registered, but status refresh failed.");
        return;
      }
      setDynamicSsh((await statusResponse.json()) as DynamicSSHData);
      setManualPublicIp("");
      setDynamicNotice(
        manualIp
          ? "IPv4 added to the registry; the address is not verified against this browser."
          : "Current public IPv4 registered.",
      );
    } catch {
      setDynamicError("Dynamic SSH API is unreachable.");
    } finally {
      setRegisteringIp(false);
    }
  }, [dynamicSsh?.currentIp, manualPublicIp, router]);

  const logout = useCallback(async () => {
    let destination = "/login";
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) destination = "/login?signout=retry";
    } catch {
      destination = "/login?signout=retry";
    }
    router.replace(destination);
    router.refresh();
  }, [router]);

  useEffect(() => {
    void refreshAll();
    const timer = window.setInterval(() => {
      void Promise.all([refreshTelemetry(), refreshManagedPeers()]);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [refreshAll, refreshTelemetry, refreshManagedPeers]);

  const accountPeers = useMemo(() => {
    const merged: PeerOption[] = (snapshot?.peers ?? []).map((peer) => ({
      id: peer.id,
      fingerprint: peer.fingerprint,
      allowedIps: [...peer.allowedIps],
    }));
    for (const managedPeer of managedPeers) {
      const existing = merged.find((peer) => peer.id === managedPeer.clientId);
      if (existing) {
        existing.allowedIps = [managedPeer.address];
      } else {
        merged.push({
          id: managedPeer.clientId,
          fingerprint: managedPeer.clientId.slice(0, 16),
          allowedIps: [managedPeer.address],
        });
      }
    }
    return merged;
  }, [managedPeers, snapshot?.peers]);

  const value = useMemo<AdminDashboardContextValue>(
    () => ({
      snapshot,
      events,
      dynamicSsh,
      peerRates,
      accounts,
      accountUsage,
      managedPeers,
      audit,
      adminPeerMetadata,
      accountPeers,
      error,
      dynamicError,
      dynamicNotice,
      accountsError,
      peerError,
      manualPublicIp,
      setManualPublicIp,
      lastUpdated,
      refreshing,
      registeringIp,
      refreshTelemetry,
      refreshManagedPeers,
      refreshAccounts,
      refreshAll,
      registerCurrentIp,
      logout,
    }),
    [
      snapshot,
      events,
      dynamicSsh,
      peerRates,
      accounts,
      accountUsage,
      managedPeers,
      audit,
      adminPeerMetadata,
      accountPeers,
      error,
      dynamicError,
      dynamicNotice,
      accountsError,
      peerError,
      manualPublicIp,
      lastUpdated,
      refreshing,
      registeringIp,
      refreshTelemetry,
      refreshManagedPeers,
      refreshAccounts,
      refreshAll,
      registerCurrentIp,
      logout,
    ],
  );

  return (
    <AdminDashboardContext.Provider value={value}>
      {children}
    </AdminDashboardContext.Provider>
  );
}

export function useAdminDashboard() {
  const context = useContext(AdminDashboardContext);
  if (!context) {
    throw new Error(
      "useAdminDashboard must be used within AdminDashboardProvider.",
    );
  }
  return context;
}
