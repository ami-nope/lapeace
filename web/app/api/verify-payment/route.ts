import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/session";
import { getRequestSession } from "@/lib/api-auth";
import { accountStoreFetch } from "@/lib/account-store";
import {
  createRazorpayClient,
  getDataPlan,
  verifyRazorpaySignature,
} from "@/lib/razorpay";

export const dynamic = "force-dynamic";

function paymentField(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 256;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getRequestSession();
  if (!session || session.role !== "user" || !session.accountId) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 4096) {
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Payment fields are required." }, { status: 400 });
  }

  const orderId = "razorpay_order_id" in body ? body.razorpay_order_id : null;
  const paymentId = "razorpay_payment_id" in body ? body.razorpay_payment_id : null;
  const signature = "razorpay_signature" in body ? body.razorpay_signature : null;
  if (!paymentField(orderId) || !paymentField(paymentId) || !paymentField(signature)) {
    return NextResponse.json({ error: "Payment fields are required." }, { status: 400 });
  }

  if (!verifyRazorpaySignature(orderId, paymentId, signature)) {
    return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
  }

  const razorpay = createRazorpayClient();
  if (!razorpay) {
    return NextResponse.json({ error: "Payment service is not configured." }, { status: 503 });
  }
  try {
    const order = (await razorpay.orders.fetch(orderId)) as {
      amount?: unknown;
      currency?: unknown;
      notes?: unknown;
    };
    const payment = (await razorpay.payments.fetch(paymentId)) as {
      order_id?: unknown;
      status?: unknown;
    };
    const notes = order.notes as Record<string, unknown> | undefined;
    const plan = getDataPlan(notes?.plan_id);
    if (
      notes?.account_id !== session.accountId ||
      !plan ||
      order.amount !== plan.amountPaise ||
      order.currency !== "INR" ||
      payment.order_id !== orderId ||
      payment.status !== "captured"
    ) {
      return NextResponse.json({ error: "Payment order does not match this account." }, { status: 400 });
    }

    const accountResponse = await accountStoreFetch(
      `internal/accounts/${encodeURIComponent(session.accountId)}`,
      "PATCH",
      {
        planId: plan.id,
        planQuotaBytes: plan.planQuotaBytes,
        dailyQuotaBytes: plan.dailyQuotaBytes,
        monthlyQuotaBytes: plan.monthlyQuotaBytes,
        emergencyQuotaBytes: plan.emergencyQuotaBytes,
        emergencyClaimedMonth: null,
        emergencyClaimedDate: null,
        uploadLimitMbps: plan.uploadLimitMbps,
        downloadLimitMbps: plan.downloadLimitMbps,
      },
    );
    if (!accountResponse.ok) {
      return NextResponse.json({ error: "Payment verified, but activation is still pending." }, { status: 503 });
    }

    const syncResponse = await fetch(new URL("/api/panel/policies", request.url), {
      method: "POST",
      headers: {
        Origin: new URL(request.url).origin,
        Cookie: request.headers.get("cookie") ?? "",
      },
      cache: "no-store",
    });
    if (!syncResponse.ok) {
      return NextResponse.json({ error: "Payment verified, but VPN policy sync is pending." }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      verified: true,
      planId: plan.id,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
    });
  } catch {
    return NextResponse.json({ error: "Payment verification service is unavailable." }, { status: 503 });
  }
}
