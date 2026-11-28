import type { Metadata } from "next";
import { PeersSection } from "@/components/admin/peers-section";
import { requireAdminSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "PEERS // AMII VPN CONTROL",
};

export default async function PeersPage() {
  await requireAdminSession();
  return <PeersSection />;
}
