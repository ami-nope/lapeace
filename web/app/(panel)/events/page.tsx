import type { Metadata } from "next";
import { EventsSection } from "@/components/admin/events-section";
import { requireAdminSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "EVENT LOG // AMII VPN CONTROL",
};

export default async function EventsPage() {
  await requireAdminSession();
  return <EventsSection />;
}
