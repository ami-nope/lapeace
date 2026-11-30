"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Activity,
  Cable,
  CircleHelp,
  HardDrive,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AdminDashboardProvider,
  useAdminDashboard,
} from "@/components/admin/admin-context";

const NAV_ITEMS = [
  { href: "/", label: "OVERVIEW", icon: LayoutDashboard },
  { href: "/peers", label: "PEERS", icon: Users },
  { href: "/traffic", label: "TRAFFIC", icon: Activity },
  { href: "/events", label: "EVENT LOG", icon: HardDrive },
  { href: "/accounts", label: "ACCOUNTS", icon: Users },
] as const;

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/" || pathname === "/overview";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminShellFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { snapshot, error, refreshing, refreshAll, logout } =
    useAdminDashboard();

  return (
    <main className="min-h-screen bg-[#090d0a]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col border-b border-[#26382b] bg-[#0c120e] lg:min-h-screen lg:w-[208px] lg:border-b-0 lg:border-r">
          <div className="flex h-12 items-center justify-between border-b border-[#26382b] px-4">
            <Link
              href="/"
              className="text-[11px] tracking-[0.12em] text-[#c5d5c7]"
            >
              <span className="text-[#65d98a]">AMII</span> // NOC
            </Link>
            <span className="text-[9px] text-[#718276]">v0.1</span>
          </div>
          <nav
            aria-label="Main navigation"
            className="flex gap-1 overflow-x-auto p-2 lg:flex-1 lg:flex-col"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isNavItemActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "flex h-8 shrink-0 items-center gap-2 border border-[#26382b] bg-[#151e17] px-2.5 text-[10px] text-[#65d98a]"
                      : "flex h-8 shrink-0 items-center gap-2 border border-transparent px-2.5 text-[10px] text-[#718276] hover:text-[#c5d5c7]"
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                </Link>
              );
            })}
          </nav>
          <div className="hidden border-t border-[#26382b] p-3 lg:block">
            <p className="mono-label">Management plane</p>
            <p className={`mt-1 flex items-center text-[9px] ${snapshot?.interface.status === "online" ? "text-[#65d98a]" : "text-[#d8a64e]"}`}>
              <span className="status-dot" />
              {snapshot?.interface.status === "online" ? "AGENT CONNECTED" : "AGENT UNAVAILABLE"}
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-[#26382b] bg-[#0c120e] px-4 py-2 sm:px-5">
            <div className="flex items-center gap-2 text-[10px]">
              <Cable className="h-3.5 w-3.5 text-[#65d98a]" aria-hidden="true" />
              <span className="text-[#718276]">INTERFACE</span>
               <span>{snapshot?.interface.name ?? "awg1"}</span>
              <span className="text-[#26382b]">|</span>
              <span className="text-[#718276]">HOST</span>
              <span>AMII-NODE</span>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`flex items-center text-[9px] ${snapshot?.interface.status === "online" ? "text-[#65d98a]" : "text-[#d8a64e]"}`}
              >
                <span className="status-dot" />
                {snapshot?.interface.status === "online"
                  ? "AGENT LINKED"
                  : "AGENT OFFLINE"}
              </span>
              <Button
                onClick={() => void refreshAll()}
                size="small"
                variant="outline"
                aria-label="Refresh dashboard"
              >
                <RefreshCw
                  className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">POLL</span>
              </Button>
              <Button
                onClick={() => void logout()}
                size="small"
                variant="quiet"
                aria-label="Sign out"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">EXIT</span>
              </Button>
            </div>
          </header>

          <div className="mx-auto flex w-full max-w-[1500px] flex-1 flex-col justify-between gap-4 p-3 sm:p-5">
            <div className="space-y-4">
              {error && (
                <div
                  className="flex items-start gap-2 border border-[#654138] bg-[#1a100e] px-3 py-2 text-[10px] text-[#e2a095]"
                  role="alert"
                >
                  <CircleHelp
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}
              {children}
            </div>

            <footer className="flex flex-wrap justify-between gap-2 border-t border-[#26382b] pt-3 text-[9px] text-[#718276]">
              <span>AMII CONTROL TERMINAL // SINGLE ADMIN</span>
              <span>
                API ROUTED SERVER-SIDE // PRIVATE KEY MATERIAL NEVER DISPLAYED
              </span>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminDashboardProvider>
      <AdminShellFrame>{children}</AdminShellFrame>
    </AdminDashboardProvider>
  );
}
