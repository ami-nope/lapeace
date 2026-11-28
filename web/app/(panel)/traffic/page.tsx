import type { Metadata } from "next";
import { TrafficSection } from "@/components/admin/traffic-section";
import { requireAdminSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "TRAFFIC // AMII VPN CONTROL",
};

export default async function TrafficPage() {
  await requireAdminSession();
  return <TrafficSection />;
}
