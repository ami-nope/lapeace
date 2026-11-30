import { NextResponse } from "next/server";
import { AgentUsageError, baselineForPeer, getAgentUsageSnapshot } from "@/lib/agent-usage";
import { accountStoreFetch } from "@/lib/account-store";
import { getRequestSession } from "@/lib/api-auth";
import { isSameOrigin, hashPassword } from "@/lib/session";
import { getPlan } from "@/lib/plans";

type RouteContext = { params: Promise<{ accountId: string }> };

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getRequestSession();
  if (!session || session.role !== "admin") {
    return jsonResponse({ error: "Authentication required." }, 401);
  }
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Invalid request origin." }, 403);
  }

  let payload: unknown;
  try {
    const text = await request.text();
    if (text.length > 8192) {
      return jsonResponse({ error: "Request body is too large." }, 413);
    }
    payload = JSON.parse(text);
  } catch {
    return jsonResponse({ error: "Invalid account update." }, 400);
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return jsonResponse({ error: "Invalid account update." }, 400);
  }
  const { password, ...updates } = payload as Record<string, unknown>;
  if (
    password !== undefined &&
    (typeof password !== "string" || password.length < 12 || password.length > 1024)
  ) {
    return jsonResponse({ error: "Password must be at least 12 characters." }, 400);
  }
  if (password !== undefined) {
    Object.assign(updates, { passwordHash: hashPassword(password) });
  }
  if ("planId" in updates) {
    const plan = getPlan(updates.planId);
    if (updates.planId !== null && !plan) {
      return jsonResponse({ error: "Unknown LaPeace plan." }, 400);
    }
    if (plan) {
      Object.assign(updates, {
        planId: plan.id,
        planQuotaBytes: plan.planQuotaBytes,
        dailyQuotaBytes: plan.dailyQuotaBytes,
        monthlyQuotaBytes: plan.monthlyQuotaBytes,
        emergencyQuotaBytes: plan.emergencyQuotaBytes,
        emergencyClaimedMonth: null,
        emergencyClaimedDate: null,
        uploadLimitMbps: plan.uploadLimitMbps,
        downloadLimitMbps: plan.downloadLimitMbps,
      });
    } else {
      Object.assign(updates, {
        planQuotaBytes: null,
        emergencyQuotaBytes: null,
        emergencyClaimedMonth: null,
        emergencyClaimedDate: null,
      });
    }
  }

  const { accountId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) {
    return jsonResponse({ error: "Account not found." }, 404);
  }
  try {
    if ("peerId" in updates) {
      if (
        typeof updates.peerId !== "string" ||
        !/^[a-f0-9]{64}$/.test(updates.peerId)
      ) {
        return jsonResponse({ error: "Invalid peer assignment." }, 400);
      }
      const profileResponse = await accountStoreFetch(
        `internal/profile?id=${encodeURIComponent(accountId)}`,
      );
      if (!profileResponse.ok) {
        return jsonResponse({ error: "Account is unavailable." }, 404);
      }
      const profile = (await profileResponse.json()) as {
        account?: { peerId?: unknown };
      };
      const currentPeerId = profile.account?.peerId;
      if (currentPeerId !== null &&
        (typeof currentPeerId !== "string" || !/^[a-f0-9]{64}$/.test(currentPeerId))) {
        return jsonResponse({ error: "Account assignment data is invalid." }, 503);
      }
      if (updates.peerId === currentPeerId) {
        delete updates.peerId;
      } else {
        const snapshot = await getAgentUsageSnapshot();
        const next = baselineForPeer(snapshot, updates.peerId);
        Object.assign(updates, {
          assignmentBoundary: {
            sampledAt: snapshot.sampledAt,
            previousUploadBytes: currentPeerId
              ? baselineForPeer(snapshot, currentPeerId).uploadBytes
              : 0,
            previousDownloadBytes: currentPeerId
              ? baselineForPeer(snapshot, currentPeerId).downloadBytes
              : 0,
            nextUploadBytes: next.uploadBytes,
            nextDownloadBytes: next.downloadBytes,
          },
        });
      }
    }
    const response = await accountStoreFetch(
      `internal/accounts/${encodeURIComponent(accountId)}`,
      "PATCH",
      updates,
    );
    return new Response(await response.arrayBuffer(), {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AgentUsageError) {
      return jsonResponse({ error: error.message }, error.status);
    }
    return jsonResponse({ error: "Account store is unavailable." }, 503);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await getRequestSession();
  if (!session || session.role !== "admin") {
    return jsonResponse({ error: "Authentication required." }, 401);
  }
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Invalid request origin." }, 403);
  }
  const { accountId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) {
    return jsonResponse({ error: "Account not found." }, 404);
  }
  try {
    const response = await accountStoreFetch(
      `internal/accounts/${encodeURIComponent(accountId)}`,
      "DELETE",
    );
    return new Response(await response.arrayBuffer(), {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return jsonResponse({ error: "Account store is unavailable." }, 503);
  }
}
