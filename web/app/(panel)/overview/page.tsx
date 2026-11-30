import { OverviewSection } from "@/components/admin/overview-section";
import { UserDashboard } from "@/components/user-dashboard";
import { requirePanelSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await requirePanelSession();
  return session.role === "user" ? <UserDashboard /> : <OverviewSection />;
}
