"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock3,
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
} from "@/components/admin/format";

export function OverviewSection() {
  const router = useRouter();
  const [warpAction, setWarpAction] = useState<"restart" | "on" | "off" | "status" | null>(null);
  const [warpOutput, setWarpOutput] = useState("");
  const [warpError, setWarpError] = useState("");
  const {
    snapshot,
    lastUpdated,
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
