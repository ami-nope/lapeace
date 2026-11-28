"use client";

import { Clock3, FileKey2, Shield } from "lucide-react";
import { useAdminDashboard } from "@/components/admin/admin-context";

export function EventsSection() {
  const { events, audit, lastUpdated } = useAdminDashboard();

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">AmneziaWG // diagnostics & audit</p>
          <h1 className="mt-1 text-base font-medium tracking-wide">
            Event log
          </h1>
        </div>
        <p className="flex items-center gap-1.5 text-[9px] text-[#718276]">
          <Clock3 className="h-3 w-3" aria-hidden="true" />
          {lastUpdated ? `LAST SAMPLE ${lastUpdated}` : "AWAITING FIRST SAMPLE"}
        </p>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="panel">
          <div className="panel-heading">
            <span className="flex items-center gap-2">
              <FileKey2
                className="h-3.5 w-3.5 text-[#65d98a]"
                aria-hidden="true"
              />{" "}
              System events
            </span>
            <span className="text-[9px] text-[#718276]">
              {events.length} EVENTS
            </span>
          </div>
          <ul className="max-h-[460px] divide-y divide-[#1e2b21] overflow-y-auto">
            {events.map((event, index) => (
              <li
                className="flex gap-3 px-3 py-2 text-[9px]"
                key={`${event.at}-${index}`}
              >
                <time className="shrink-0 text-[#718276]">
                  {new Date(event.at).toLocaleTimeString()}
                </time>
                <span
                  className={
                    event.level === "warning"
                      ? "text-[#d8a64e]"
                      : "text-[#9caf9e]"
                  }
                >
                  {event.message}
                </span>
              </li>
            ))}
            {events.length === 0 && (
              <li className="px-3 py-6 text-center text-[10px] text-[#718276]">
                No agent events received.
              </li>
            )}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <span className="flex items-center gap-2">
              <Shield
                className="h-3.5 w-3.5 text-[#d8a64e]"
                aria-hidden="true"
              />{" "}
              Security / admin activity
            </span>
            <span className="text-[9px] text-[#718276]">
              RETAINED {audit?.retentionDays ?? 3} DAYS
            </span>
          </div>
          {audit?.failedLoginCount ? (
            <p className="border-b border-[#26382b] px-3 py-2 text-[9px] text-[#d8a64e]">
              ALERT: {audit.failedLoginCount} FAILED LOGIN ATTEMPTS IN RETENTION
              WINDOW
            </p>
          ) : null}
          <ul className="max-h-[460px] divide-y divide-[#1e2b21] overflow-y-auto">
            {(audit?.events ?? []).map((entry) => (
              <li
                className="flex justify-between gap-2 px-3 py-2 text-[9px]"
                key={entry.id}
              >
                <span className="text-[#9caf9e]">
                  {entry.action.replaceAll("_", " ")} · {entry.subject}
                </span>
                <time className="shrink-0 text-[#718276]" dateTime={entry.at}>
                  {new Date(entry.at).toLocaleString()}
                </time>
              </li>
            ))}
            {!audit?.events.length && (
              <li className="px-3 py-6 text-center text-[10px] text-[#718276]">
                No recent account events.
              </li>
            )}
          </ul>
        </section>
      </div>
    </>
  );
}
