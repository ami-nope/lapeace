import { redirect } from "next/navigation";
import { getRequestSession } from "@/lib/api-auth";

export async function requirePanelSession() {
  const session = await getRequestSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdminSession() {
  const session = await requirePanelSession();
  if (session.role !== "admin") {
    redirect("/overview");
  }
  return session;
}
