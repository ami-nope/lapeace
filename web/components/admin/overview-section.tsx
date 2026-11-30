"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock3,
  Shield,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAdminDashboard } from "@/components/admin/admin-context";
import { Metric } from "@/components/admin/metric";
import {
  formatBytes,
  formatRate,
  formatTimestamp,
} from "@/components/admin/format";

export function OverviewSection() {
  const router = useRouter();
  const [warpAction, setWarpAction] = useState<"restart" | "on" | "off" | "status" | null>(null);
  const [warpOutput, setWarpOutput] = useState("");
  const [warpError, setWarpError] = useState("");
  const {
    snapshot,
    dynamicSsh,
    dynamicError,
    dynamicNotice,
    manualPublicIp,
    setManualPublicIp,
    lastUpdated,
    registeringIp,
    registerCurrentIp,
  } = useAdminDashboard();

  const peers = snapshot?.peers ?? [];
  const todayBytes = peers.reduce((total, peer) => total + peer.todayBytes, 0);

  async function runWarp(action: "restart" | "on" | "off" | "status") {
    if (action === "restart" && !window.confirm("Restart WARP? Current WARP connections will reset briefly.")) return;
    setWarpAction(action);
    setWarpError("");
    setWarpOutput("");
    try {
      const response = await fetch("/api/panel/warp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const result = (await response.json()) as { output?: string; error?: string; detail?: string };
      if (!response.ok) {
        throw new Error(result.error ?? result.detail ?? `WARP ${action} failed.`);
      }
      setWarpOutput(result.output || `warp ${action} completed.`);
    } catch (caught) {
      setWarpError(caught instanceof Error ? caught.message : "WARP command failed.");
    } finally {
      setWarpAction(null);
    }
  }

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">AmneziaWG // operations</p>
          <h1 className="mt-1 text-base font-medium tracking-wide">
            Network overview
          </h1>
        </div>
        <p className="flex items-center gap-1.5 text-[9px] text-[#718276]">
          <Clock3 className="h-3 w-3" aria-hidden="true" />
          {lastUpdated ? `LAST SAMPLE ${lastUpdated}` : "AWAITING FIRST SAMPLE"}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric
          label="Active peers"
          value={
            snapshot
              ? String(peers.filter((peer) => peer.status === "connected").length)
              : "—"
          }
          detail={
            snapshot
              ? `${peers.length} configured on ${snapshot.interface.name}`
              : "WAITING FOR AGENT"
          }
          icon={Users}
        />
        <Metric
          label="Transferred today"
          value={snapshot ? formatBytes(todayBytes) : "—"}
          detail="UPLOAD + DOWNLOAD / IST DAY"
          icon={ArrowDownToLine}
        />
        <Metric
          label="Upload throughput"
          value={formatRate(snapshot?.interface.rxBps)}
          detail={`PEER AGGREGATE ${formatBytes(snapshot?.interface.rxBytes)}`}
          icon={ArrowUpFromLine}
          accent="text-[#d8a64e]"
        />
        <Metric
          label="Download throughput"
          value={formatRate(snapshot?.interface.txBps)}
          detail={`PEER AGGREGATE ${formatBytes(snapshot?.interface.txBytes)}`}
          icon={ArrowDownToLine}
        />
      </div>

      <section className="panel" aria-labelledby="dynamic-ssh-title">
        <div className="panel-heading">
          <span id="dynamic-ssh-title" className="flex items-center gap-2">
            <Shield className="h-3.5 w-3.5 text-[#d8a64e]" aria-hidden="true" />
            Dynamic SSH access
          </span>
          <span className="text-[9px] text-[#718276]">
            WARP EXCLUSION REGISTRY
          </span>
        </div>
        <div className="grid gap-3 p-3 lg:grid-cols-[minmax(230px,0.8fr)_minmax(0,1.2fr)]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="border border-[#26382b] bg-[#090d0a] p-2.5">
                <p className="mono-label">Detected public IPv4</p>
                <p className="mt-1 break-all text-[12px] text-[#c5d5c7]">
                  {dynamicSsh?.currentIp ?? "UNAVAILABLE"}
                </p>
              </div>
              <div className="border border-[#26382b] bg-[#090d0a] p-2.5">
                <p className="mono-label">Registration status</p>
                <p
                  className={`mt-1 text-[10px] ${dynamicSsh?.registrationStatus === "active" ? "text-[#65d98a]" : "text-[#d8a64e]"}`}
                >
                  {(dynamicSsh?.registrationStatus ?? "unknown")
                    .replace("_", " ")
                    .toUpperCase()}
                </p>
              </div>
              <div className="border border-[#26382b] bg-[#090d0a] p-2.5">
                <p className="mono-label">Last successful registration</p>
                <p className="mt-1 text-[9px] text-[#9caf9e]">
                  {formatTimestamp(dynamicSsh?.lastSuccessfulRegistration)}
                </p>
              </div>
              <div className="border border-[#26382b] bg-[#090d0a] p-2.5">
                <p className="mono-label">Last VPS synchronization</p>
                <p className="mt-1 text-[9px] text-[#9caf9e]">
                  {formatTimestamp(dynamicSsh?.lastVpsSync?.syncedAt)}
                </p>
                {dynamicSsh?.lastVpsSync && (
                  <>
                    <p
                      className={`mt-1 text-[9px] ${dynamicSsh.lastVpsSync.status === "ok" ? "text-[#65d98a]" : "text-[#d8a64e]"}`}
                    >
                      {dynamicSsh.lastVpsSync.status.toUpperCase()} · +
                      {dynamicSsh.lastVpsSync.added} / −
                      {dynamicSsh.lastVpsSync.removed}
                    </p>
                    <p className="mt-1 break-words text-[9px] text-[#718276]">
                      {dynamicSsh.lastVpsSync.message}
                    </p>
                  </>
                )}
                {!dynamicSsh?.lastVpsSync && (
                  <p className="mt-1 text-[9px] text-[#d8a64e]">
                    NO VPS SYNC REPORT; WARP EXCLUSION UPDATES ARE UNCONFIRMED.
                  </p>
                )}
              </div>
            </div>
            {dynamicSsh && !dynamicSsh.currentIp && (
              <label className="block border border-[#26382b] bg-[#090d0a] p-2.5">
                <span className="mono-label">Manual public IPv4 fallback</span>
                <input
                  autoComplete="off"
                  className="mt-1 h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] text-[#c5d5c7] outline-none focus:border-[#65d98a]"
                  inputMode="decimal"
                  maxLength={15}
                  onChange={(event) => setManualPublicIp(event.target.value)}
                  placeholder="Enter your public IPv4"
                  value={manualPublicIp}
                />
                <span className="mt-1 block text-[9px] text-[#718276]">
                  Only globally routable IPv4 addresses are accepted. Manual
                  entries are not verified as your address.
                </span>
              </label>
            )}
            <Button
              className="w-full"
              disabled={
                (!dynamicSsh?.currentIp && !manualPublicIp.trim()) ||
                registeringIp
              }
              onClick={() => void registerCurrentIp()}
              variant="outline"
            >
              {registeringIp
                ? "REGISTERING…"
                : dynamicSsh?.currentIp
                  ? "REGISTER MY CURRENT IP"
                  : "REGISTER MANUAL IPv4"}
            </Button>
            <p
              aria-live="polite"
              className="min-h-4 text-[9px] text-[#d8a64e]"
            >
              {dynamicError || dynamicSsh?.ipError || ""}
            </p>
            {dynamicNotice && (
              <p aria-live="polite" className="text-[9px] text-[#65d98a]">
                {dynamicNotice}
              </p>
            )}
          </div>

          <div className="min-w-0 border border-[#26382b] bg-[#090d0a]">
            <div className="flex justify-between border-b border-[#26382b] px-3 py-2">
              <span className="mono-label">Registered dynamic IPs</span>
              <span className="text-[9px] text-[#718276]">
                {dynamicSsh?.records.length ?? 0} RECORDS
              </span>
            </div>
            <div className="max-h-52 overflow-y-auto">
              {dynamicSsh?.records.length ? (
                <ul className="divide-y divide-[#1e2b21]">
                  {dynamicSsh.records.map((record) => {
                    const expiryTime =
                      Date.parse(record.lastUsedAt) + 15 * 24 * 60 * 60 * 1000;
                    const expiryAt = Number.isFinite(expiryTime)
                      ? new Date(expiryTime).toISOString()
                      : "";
                    return (
                      <li
                        className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-3 py-2"
                        key={record.ip}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] text-[#c5d5c7]">
                            {record.ip}
                          </p>
                          <p className="mt-0.5 text-[9px] text-[#718276]">
                            LAST USED {formatTimestamp(record.lastUsedAt)}
                          </p>
                          <p className="text-[9px] text-[#718276]">
                            EXPIRES {formatTimestamp(expiryAt)} ·{" "}
                            {record.registrationSource}
                          </p>
                        </div>
                        <span
                          className={`self-center text-[9px] ${record.status === "active" ? "text-[#65d98a]" : "text-[#d8a64e]"}`}
                        >
                          {record.status.toUpperCase()}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-3 py-5 text-center text-[10px] text-[#718276]">
                  No dynamic IPs registered.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="warp-control-title">
        <div className="panel-heading">
          <span id="warp-control-title">WARP control</span>
          <span className="text-[9px] text-[#718276]">ADMIN ONLY // VPS COMMAND</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 p-3">
          <Button
            disabled={warpAction !== null}
            onClick={() => void runWarp("restart")}
            variant="outline"
          >
            {warpAction === "restart" ? "RESTARTING…" : "RESTART WARP"}
          </Button>
          <Button disabled={warpAction !== null} onClick={() => void runWarp("on")} variant="outline">
            {warpAction === "on" ? "STARTING…" : "WARP ON"}
          </Button>
          <Button disabled={warpAction !== null} onClick={() => void runWarp("off")} variant="danger">
            {warpAction === "off" ? "STOPPING…" : "WARP OFF"}
          </Button>
          <Button disabled={warpAction !== null} onClick={() => void runWarp("status")} variant="quiet">
            {warpAction === "status" ? "READING…" : "WARP STATUS"}
          </Button>
          <p className="basis-full text-[9px] text-[#718276]">
            Restart briefly drops WARP and resets active connections. Use OFF/ON for gaming tests.
          </p>
          {warpError && <p className="basis-full text-[9px] text-[#e2a095]" role="alert">{warpError}</p>}
          {warpOutput && (
            <pre className="basis-full overflow-x-auto border border-[#26382b] bg-[#090d0a] p-2 text-[9px] leading-4 text-[#9caf9e]">{warpOutput}</pre>
          )}
        </div>
      </section>
    </>
  );
}
