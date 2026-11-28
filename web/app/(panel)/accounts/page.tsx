import type { Metadata } from "next";
import { AccountsSection } from "@/components/admin/accounts-section";
import { requireAdminSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ACCOUNTS // AMII VPN CONTROL",
};

export default async function AccountsPage() {
  await requireAdminSession();
  return <AccountsSection />;
}
