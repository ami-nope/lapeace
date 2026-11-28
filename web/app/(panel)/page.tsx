import type { Metadata } from "next";
import { OverviewSection } from "@/components/admin/overview-section";
import { UserDashboard } from "@/components/user-dashboard";
import { requirePanelSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "OVERVIEW // AMII VPN CONTROL",
};

export default async function HomePage() {
  const session = await requirePanelSession();
  if (session.role === "user") {
    return <UserDashboard />;
  }
  return <OverviewSection />;
}
