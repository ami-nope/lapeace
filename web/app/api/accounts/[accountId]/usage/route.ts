import { NextResponse } from "next/server";
import { AgentUsageError, baselineForPeer, getAgentUsageSnapshot } from "@/lib/agent-usage";
import { accountStoreFetch } from "@/lib/account-store";
import { getRequestSession } from "@/lib/api-auth";
import {
  calculateAccountUsage,
  isUsageAssignment,
  UsageTelemetryUnavailableError,
} from "@/lib/usage-accounting";

type RouteContext = { params: Promise<{ accountId: string }> };

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const session = await getRequestSession();
  if (!session || session.role !== "admin") {
    return jsonResponse({ error: "Administrator access required." }, 401);
  }
  const { accountId } = await context.params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(accountId)) {
    return jsonResponse({ error: "Invalid account identifier." }, 400);
  }

  let profileResponse: Response;
  try {
    profileResponse = await accountStoreFetch(
      `internal/profile?id=${encodeURIComponent(accountId)}`,
    );
  } catch {
    return jsonResponse({ error: "Account store is unavailable." }, 503);
  }
  if (!profileResponse.ok) {
    return jsonResponse(
      { error: "Account is unavailable." },
      profileResponse.status === 404 ? 404 : profileResponse.status,
    );
  }

  let profile: unknown;
  try {
    profile = await profileResponse.json();
  } catch {
    return jsonResponse({ error: "Account store returned invalid profile data." }, 503);
  }
  if (
    typeof profile !== "object" ||
    profile === null ||
    !("account" in profile) ||
    typeof profile.account !== "object" ||
    profile.account === null ||
    !("peerId" in profile.account) ||
    !(profile.account.peerId === null ||
      (typeof profile.account.peerId === "string" &&
        /^[a-f0-9]{64}$/.test(profile.account.peerId))) ||
    !("dailyQuotaBytes" in profile.account) ||
    !("monthlyQuotaBytes" in profile.account) ||
    (profile.account.dailyQuotaBytes !== null &&
      (typeof profile.account.dailyQuotaBytes !== "number" ||
        !Number.isSafeInteger(profile.account.dailyQuotaBytes))) ||
    (profile.account.monthlyQuotaBytes !== null &&
      (typeof profile.account.monthlyQuotaBytes !== "number" ||
        !Number.isSafeInteger(profile.account.monthlyQuotaBytes))) ||
    !("usageAssignments" in profile.account)
  ) {
    return jsonResponse({ error: "Account usage data is invalid." }, 503);
  }
  if (profile.account.peerId === null) {
    return jsonResponse({ error: "Account has no assigned peer yet." }, 409);
  }
  const account = profile.account as {
    peerId: string;
    dailyQuotaBytes: number | null;
    monthlyQuotaBytes: number | null;
    usageAssignments: unknown;
  };

  let snapshot;
  try {
    snapshot = await getAgentUsageSnapshot();
  } catch (error) {
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Agent telemetry unavailable." },
      error instanceof AgentUsageError ? error.status : 503,
    );
  }

  let assignments: unknown = account.usageAssignments;
  if (!Array.isArray(assignments) || !assignments.every(isUsageAssignment)) {
    return jsonResponse({ error: "Account assignment history is invalid." }, 503);
  }
  if (assignments.length === 0) {
    try {
      const baseline = baselineForPeer(snapshot, account.peerId);
      const migration = await accountStoreFetch(
        "internal/profile/assignment-baseline",
        "POST",
        { id: accountId, baseline },
      );
      if (!migration.ok) {
        return jsonResponse({ error: "Could not initialize account usage tracking." }, 503);
      }
      assignments = (await migration.json()).usageAssignments;
    } catch (error) {
      return jsonResponse(
        { error: error instanceof Error ? error.message : "Could not initialize usage tracking." },
        error instanceof AgentUsageError ? error.status : 503,
      );
    }
  }
  if (!Array.isArray(assignments) || !assignments.every(isUsageAssignment)) {
    return jsonResponse({ error: "Account assignment history is invalid." }, 503);
  }

  try {
    return jsonResponse(
      calculateAccountUsage({
        assignments,
        snapshot,
        dailyQuotaBytes: account.dailyQuotaBytes,
        monthlyQuotaBytes: account.monthlyQuotaBytes,
      }),
    );
  } catch (error) {
    if (error instanceof UsageTelemetryUnavailableError) {
      return jsonResponse({ error: error.message }, 503);
    }
    throw error;
  }
}
