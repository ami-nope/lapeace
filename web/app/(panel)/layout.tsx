import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { requirePanelSession } from "@/lib/panel-auth";

export const dynamic = "force-dynamic";

export default async function PanelLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await requirePanelSession();

  if (session.role === "admin") {
    return <AdminShell>{children}</AdminShell>;
  }

  return <>{children}</>;
}
