"use client";

import { useMemo } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock3,
  Gauge,
} from "lucide-react";
import { useAdminDashboard } from "@/components/admin/admin-context";
import { Metric } from "@/components/admin/metric";
import { formatBytes, formatRate } from "@/components/admin/format";
import type { Snapshot } from "@/components/admin/types";

function TrafficGraph({ snapshot }: { snapshot: Snapshot | null }) {
  const points = useMemo(() => {
    const history = snapshot?.history ?? [];
    if (history.length < 2) return null;
    const max = Math.max(
      1,
      ...history.map((item) => item.rxBytes + item.txBytes),
    );
    const plot = (value: number, index: number) => {
      const x = (index / Math.max(1, history.length - 1)) * 100;
      const y = 90 - (value / max) * 78;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    };
    return {
      rx: history.map((item, index) => plot(item.rxBytes, index)).join(" "),
      tx: history.map((item, index) => plot(item.txBytes, index)).join(" "),
      labels: history,
    };
  }, [snapshot]);

  return (
    <section className="panel">
      <div className="panel-heading">
        <span className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-[#65d98a]" aria-hidden="true" />
          Transfer history
        </span>
        <span className="text-[9px] text-[#718276]">DAILY / 14D</span>
      </div>
      <div className="p-3">
        {points ? (
          <>
            <div className="h-[220px] border border-[#26382b] bg-[#090d0a] p-2">
              <svg
                aria-label="Daily client upload and download history"
                className="h-full w-full"
                preserveAspectRatio="none"
                role="img"
                viewBox="0 0 100 100"
              >
                {[12, 32, 52, 72, 92].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    x2="100"
                    y1={y}
                    y2={y}
                    stroke="#26382b"
                    strokeDasharray="1 1"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <path
                  d={points.rx}
                  fill="none"
                  stroke="#65d98a"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={points.tx}
                  fill="none"
                  stroke="#d8a64e"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            <div className="mt-2 flex justify-between text-[9px] text-[#718276]">
              <span>{points.labels[0]?.date ?? "—"}</span>
              <span className="flex gap-3">
                <span className="text-[#65d98a]">■ UPLOAD</span>
                <span className="text-[#d8a64e]">■ DOWNLOAD</span>
              </span>
              <span>
                {points.labels[points.labels.length - 1]?.date ?? "—"}
              </span>
            </div>
          </>
        ) : (
          <div className="flex h-[220px] items-center justify-center border border-dashed border-[#26382b] bg-[#090d0a] px-4 text-center text-[10px] text-[#718276]">
            History will appear after the authenticated agent has collected
            samples.
          </div>
        )}
      </div>
    </section>
  );
}

export function TrafficSection() {
  const { snapshot, lastUpdated } = useAdminDashboard();
  const peers = snapshot?.peers ?? [];
  const todayBytes = peers.reduce((total, peer) => total + peer.todayBytes, 0);
  const historyRows = [...(snapshot?.history ?? [])].reverse();

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">AmneziaWG // bandwidth & accounting</p>
          <h1 className="mt-1 text-base font-medium tracking-wide">Traffic</h1>
        </div>
        <p className="flex items-center gap-1.5 text-[9px] text-[#718276]">
          <Clock3 className="h-3 w-3" aria-hidden="true" />
          {lastUpdated ? `LAST SAMPLE ${lastUpdated}` : "AWAITING FIRST SAMPLE"}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <TrafficGraph snapshot={snapshot} />

        <section className="panel">
          <div className="panel-heading">
            <span>Daily totals</span>
            <span className="text-[9px] text-[#718276]">
              {historyRows.length} DAYS
            </span>
          </div>
          <div className="max-h-[268px] overflow-y-auto">
            <table className="w-full border-collapse text-left text-[10px]">
              <thead>
                <tr className="border-b border-[#26382b] text-[9px] text-[#718276]">
                  <th className="px-3 py-2 font-normal">DATE</th>
                  <th className="px-3 py-2 font-normal">UPLOAD</th>
                  <th className="px-3 py-2 font-normal">DOWNLOAD</th>
                  <th className="px-3 py-2 font-normal">TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((row) => (
                  <tr
                    className="border-b border-[#1e2b21] last:border-0"
                    key={row.date}
                  >
                    <td className="px-3 py-2 text-[#c5d5c7]">{row.date}</td>
                    <td className="px-3 py-2 text-[#65d98a]">
                      {formatBytes(row.rxBytes)}
                    </td>
                    <td className="px-3 py-2 text-[#d8a64e]">
                      {formatBytes(row.txBytes)}
                    </td>
                    <td className="px-3 py-2 text-[#9caf9e]">
                      {formatBytes(row.rxBytes + row.txBytes)}
                    </td>
                  </tr>
                ))}
                {!historyRows.length && (
                  <tr>
                    <td
                      className="px-3 py-6 text-center text-[10px] text-[#718276]"
                      colSpan={4}
                    >
                      No daily history collected yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <span className="flex items-center gap-2">
            <Gauge className="h-3.5 w-3.5 text-[#d8a64e]" aria-hidden="true" />{" "}
            Usage accounting
          </span>
          <span className="text-[9px] text-[#718276]">JSON SNAPSHOTS</span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-[#26382b]">
          <div className="p-3">
            <p className="mono-label">Accounting status</p>
            <p className="mt-1 text-[11px]">
              {snapshot ? "SAMPLING" : "NOT CONNECTED"}
            </p>
          </div>
          <div className="p-3">
            <p className="mono-label">Persistence</p>
            <p className="mt-1 text-[11px]">LOCAL JSON / AGENT</p>
          </div>
        </div>
      </section>
    </>
  );
}
