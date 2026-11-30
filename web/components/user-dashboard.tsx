"use client";

import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  FileKey2,
  HardDrive,
  LogOut,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Metric } from "@/components/admin/metric";
import {
  formatBytes,
  formatIstTimestamp,
  formatRate,
} from "@/components/admin/format";
import type { UserSummary } from "@/components/admin/types";
import {
  formatRestrictionExpiry,
  userRestrictionLabel,
} from "@/lib/managed-peer-state";

export function UserDashboard() {
  const router = useRouter();
  const [userSummary, setUserSummary] = useState<UserSummary | null>(null);
  const [error, setError] = useState("");
  const [claimingEmergency, setClaimingEmergency] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/panel/summary", { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? `Account returned HTTP ${response.status}.`);
        setUserSummary(null);
        return;
      }
      setUserSummary((await response.json()) as UserSummary);
      setError("");
    } catch {
      setError("Account telemetry is unavailable.");
      setUserSummary(null);
    }
  }, [router]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function logout() {
    let destination = "/login";
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) destination = "/login?signout=retry";
    } catch {
      destination = "/login?signout=retry";
    }
    router.replace(destination);
    router.refresh();
  }

  async function claimEmergency() {
    setClaimingEmergency(true);
    setError("");
    try {
      const response = await fetch("/api/panel/emergency", { method: "POST" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Emergency data could not be activated.");
        return;
      }
      await refresh();
    } catch {
      setError("Emergency data service is unavailable.");
    } finally {
      setClaimingEmergency(false);
    }
  }

  const dailyQuota = userSummary?.dailyQuotaBytes ?? null;
  const monthlyQuota = userSummary?.monthlyQuotaBytes ?? null;
  const dailyRemaining = userSummary?.dailyRemainingBytes ?? null;
  const monthlyRemaining = userSummary?.monthlyRemainingBytes ?? null;
  const quotaPercent =
    dailyQuota && dailyQuota > 0
      ? Math.min(100, ((userSummary?.todayBytes ?? 0) / dailyQuota) * 100)
      : 0;
  const monthlyQuotaPercent =
    monthlyQuota && monthlyQuota > 0
      ? Math.min(100, ((userSummary?.monthlyBytes ?? 0) / monthlyQuota) * 100)
      : 0;

  return (
    <main className="min-h-screen bg-[#090d0a] px-3 py-5 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-3">
        <header className="flex items-center justify-between border border-[#26382b] bg-[#0c120e] px-4 py-3">
          <div>
            <p className="text-[11px] tracking-[0.12em] text-[#c5d5c7]">
              <span className="text-[#61f3d5]">LAPEACE</span> // PRIVATE LINK
            </p>
            <p className="mt-1 text-[9px] text-[#718276]">USAGE CONSOLE · IST</p>
          </div>
          <Button onClick={() => void logout()} size="small" variant="quiet">
            <LogOut className="h-3 w-3" aria-hidden="true" /> SIGN OUT
          </Button>
        </header>

        <section className="panel p-4 sm:p-5">
          <p className="mono-label">Welcome back</p>
          <h1 className="mt-1 text-sm text-[#c5d5c7]">
            Hey there—your link is ready. Here are today’s numbers; keep it
            smooth.
          </h1>
          <p aria-live="polite" className="mt-2 min-h-4 text-[10px] text-[#d8a64e]">
            {error}
          </p>
          {userSummary?.planId && (
            <p className="mt-2 text-[10px] text-[#61f3d5]">
              ACTIVE PLAN · {userSummary.planId.toUpperCase()}
            </p>
          )}
        </section>

        {userSummary?.activationPending && (
          <section className="panel border-[#61f3d5] bg-[#0a1718] p-4">
            <p className="mono-label text-[#61f3d5]">Next step</p>
            <h2 className="mt-2 text-base text-[#e6fffb]">Your account is ready. Your VPN profile is next.</h2>
            <p className="mt-2 max-w-2xl text-[10px] leading-6 text-[#8db8b9]">
              Your plan is attached to this account. We are assigning a private device profile now;
              configuration download and live usage will appear here as soon as activation is complete.
            </p>
          </section>
        )}

        <section className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="mono-label">Your VPN profile</p>
            <p className="mt-1 text-[10px] text-[#718276]">
              Download the configuration for your assigned peer. Keep this file
              private.
            </p>
          </div>
          {userSummary?.activationPending ? (
            <span className="text-[10px] text-[#d8a64e]">ACTIVATION PENDING</span>
          ) : (
            <a
              className="inline-flex h-8 items-center gap-2 border border-[#354839] px-3 text-[10px] text-[#65d98a] hover:border-[#65d98a]"
              download
              href="/api/panel/profile/config"
            >
              <FileKey2 className="h-3.5 w-3.5" aria-hidden="true" />
              DOWNLOAD CONFIG
            </a>
          )}
        </section>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Data used today"
            value={formatBytes(userSummary?.todayBytes)}
            detail="UPLOAD + DOWNLOAD"
            icon={HardDrive}
          />
          <Metric
            label="Uploaded today"
            value={formatBytes(userSummary?.todayUploadBytes)}
            detail={`CURRENT RATE ${formatRate(userSummary?.uploadBps)}`}
            icon={ArrowUpFromLine}
          />
          <Metric
            label="Downloaded today"
            value={formatBytes(userSummary?.todayDownloadBytes)}
            detail={`CURRENT RATE ${formatRate(userSummary?.downloadBps)}`}
            icon={ArrowDownToLine}
            accent="text-[#d8a64e]"
          />
          <Metric
            label="Data used this month"
            value={formatBytes(userSummary?.monthlyBytes)}
            detail="UPLOAD + DOWNLOAD · IST MONTH"
            icon={Activity}
          />
        </div>

        <section className="panel p-4">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="mono-label">Today’s quota</p>
                  <p className="mt-1 text-sm text-[#c5d5c7]">
                    {!userSummary
                      ? "USAGE UNAVAILABLE"
                      : dailyQuota === null
                        ? `${formatBytes(userSummary?.todayBytes)} USED · NO DAILY CAP`
                        : `${formatBytes(userSummary?.todayBytes)} USED · ${formatBytes(dailyRemaining)} REMAINING`}
                  </p>
                </div>
                {userSummary && dailyQuota !== null && (
                  <p className="text-[10px] text-[#718276]">
                    LIMIT {formatBytes(dailyQuota)}
                  </p>
                )}
              </div>
              {dailyQuota !== null && (
                <div
                  aria-label={`Daily usage ${Math.round(quotaPercent)} percent`}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={Math.round(quotaPercent)}
                  className="mt-3 h-2 border border-[#26382b] bg-[#090d0a]"
                  role="progressbar"
                >
                  <div
                    className="h-full bg-[#65d98a]"
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="mono-label">Monthly quota</p>
                  <p className="mt-1 text-sm text-[#c5d5c7]">
                    {!userSummary
                      ? "USAGE UNAVAILABLE"
                      : monthlyQuota === null
                        ? `${formatBytes(userSummary?.monthlyBytes)} USED · NO MONTHLY CAP`
                        : `${formatBytes(userSummary?.monthlyBytes)} USED · ${formatBytes(monthlyRemaining)} REMAINING`}
                  </p>
                </div>
                {userSummary && monthlyQuota !== null && (
                  <p className="text-[10px] text-[#718276]">
                    LIMIT {formatBytes(monthlyQuota)}
                  </p>
                )}
              </div>
              {monthlyQuota !== null && (
                <div
                  aria-label={`Monthly usage ${Math.round(monthlyQuotaPercent)} percent`}
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={Math.round(monthlyQuotaPercent)}
                  className="mt-3 h-2 border border-[#26382b] bg-[#090d0a]"
                  role="progressbar"
                >
                  <div
                    className="h-full bg-[#65d98a]"
                    style={{ width: `${monthlyQuotaPercent}%` }}
                  />
                </div>
              )}
            </div>
          </div>
          <p className="mt-3 text-[9px] text-[#718276]">
            {userSummary?.estimated
              ? `Some historical days are estimated for display (${userSummary.estimatedDays.join(", ")}); enforcement uses observed counters only.`
              : "Usage is based on observed VPN counters. Quota restrictions keep the tunnel connected while blocking internet forwarding."}
          </p>
          <p className="mt-2 text-[9px] text-[#718276]">
            LAST TELEMETRY SAMPLE{" "}
            {userSummary
              ? formatIstTimestamp(userSummary.sampledAt)
              : "UNAVAILABLE"}
          </p>
        </section>

        <section className="panel p-4" aria-live="polite">
          <p className="mono-label">Internet access</p>
          <p
            className={`mt-1 text-sm ${
              userSummary?.internetAccess === "blocked"
                ? "text-[#e2a095]"
                : "text-[#65d98a]"
            }`}
          >
            {userSummary?.activationPending
              ? "ACTIVATION PENDING"
              : userSummary
              ? userRestrictionLabel(
                  userSummary.internetAccess,
                  userSummary.blockReasons,
                )
              : "STATUS UNAVAILABLE"}
          </p>
          {userSummary && formatRestrictionExpiry(userSummary.blockedUntil) && (
            <p className="mt-1 text-[9px] text-[#718276]">
              UNTIL {formatRestrictionExpiry(userSummary.blockedUntil)}
            </p>
          )}
          <p className="mt-2 text-[9px] text-[#718276]">
            The VPN tunnel remains connected while internet forwarding is restricted.
          </p>
        </section>

        {userSummary && userSummary.emergencyQuotaBytes !== null && (
          <section className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="mono-label">Emergency reserve</p>
              <p className="mt-1 text-sm text-[#c5d5c7]">
                {userSummary.emergencyClaimedThisMonth
                  ? userSummary.emergencyActiveToday
                    ? "ACTIVE FOR TODAY"
                    : "CLAIMED THIS MONTH"
                  : `${formatBytes(userSummary.emergencyQuotaBytes)} AVAILABLE AFTER DAILY CAP`}
              </p>
            </div>
            {!userSummary.emergencyClaimedThisMonth && (
              <Button
                disabled={!userSummary.emergencyClaimAvailable || claimingEmergency}
                onClick={() => void claimEmergency()}
                size="small"
              >
                {claimingEmergency ? "ACTIVATING..." : "CLAIM EMERGENCY DATA"}
              </Button>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
