import { NextResponse } from "next/server";
import { accountStoreFetch } from "@/lib/account-store";
import { isSameOrigin, createSessionToken, hashPassword, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/session";
import { getPlan } from "@/lib/plans";

export const dynamic = "force-dynamic";

function validUsername(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{2,47}$/.test(value);
}

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Invalid request origin." }, 403);
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 4096) return jsonResponse({ error: "Request body is too large." }, 413);
    body = JSON.parse(text);
  } catch {
    return jsonResponse({ error: "Invalid account details." }, 400);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("username" in body) ||
    !("password" in body) ||
    !validUsername(body.username) ||
    typeof body.password !== "string" ||
    body.password.length < 12 ||
    body.password.length > 1024
  ) {
    return jsonResponse({ error: "Use a username and a password of at least 12 characters." }, 400);
  }
  if (!process.env.PANEL_SESSION_SECRET || !process.env.ACCOUNT_STORE_API_URL || !process.env.ACCOUNT_STORE_TOKEN) {
    return jsonResponse({ error: "Account creation is not configured." }, 503);
  }

  try {
    const starterPlan = getPlan("ignite");
    const upstream = await accountStoreFetch("internal/accounts", "POST", {
      username: body.username,
      passwordHash: hashPassword(body.password),
      peerId: null,
      planId: starterPlan?.id ?? null,
      note: "Customer signup",
      dailyQuotaBytes: starterPlan?.dailyQuotaBytes ?? null,
      monthlyQuotaBytes: null,
      planQuotaBytes: starterPlan?.planQuotaBytes ?? null,
      emergencyQuotaBytes: starterPlan?.emergencyQuotaBytes ?? null,
      emergencyClaimedMonth: null,
      emergencyClaimedDate: null,
      uploadLimitMbps: starterPlan?.uploadLimitMbps ?? null,
      downloadLimitMbps: starterPlan?.downloadLimitMbps ?? null,
      maxConcurrentConnections: null,
      accessWindow: null,
      assignmentBaseline: null,
    });
    const result = (await upstream.json().catch(() => null)) as {
      account?: { id?: unknown };
      error?: string;
    } | null;
    if (!upstream.ok) {
      const status =
        upstream.status === 409 ? 409 : upstream.status >= 500 ? 503 : 400;
      return jsonResponse(
        { error: upstream.status === 409 ? "That username is already in use." : result?.error ?? "Account creation failed." },
        status,
      );
    }
    const accountId = result?.account?.id;
    if (typeof accountId !== "string") return jsonResponse({ error: "Account creation returned invalid data." }, 503);
    const token = createSessionToken({
      subject: accountId,
      role: "user",
      accountId,
      authVersion: 0,
    });
    if (!token) return jsonResponse({ error: "Session signing is not configured." }, 503);

    const response = jsonResponse({ authenticated: true, accountId }, 201);
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    return response;
  } catch {
    return jsonResponse({ error: "Account service is unavailable." }, 503);
  }
}
