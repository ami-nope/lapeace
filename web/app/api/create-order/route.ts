import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/session";
import { getRequestSession } from "@/lib/api-auth";
import {
  createRazorpayClient,
  getDataPlan,
  publicRazorpayKeyId,
  RAZORPAY_CURRENCY,
} from "@/lib/razorpay";

export const dynamic = "force-dynamic";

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

  const planId =
    typeof body === "object" && body !== null && "planId" in body
      ? body.planId
      : null;
  const plan = getDataPlan(planId);
  if (!plan) {
    return NextResponse.json({ error: "Unknown data plan." }, { status: 400 });
  }
  if (plan.amountPaise < 100) {
    return NextResponse.json({ error: "Payment amount is below ₹1." }, { status: 400 });
  }

  const razorpay = createRazorpayClient();
  const keyId = publicRazorpayKeyId();
  if (!razorpay || !keyId) {
    return NextResponse.json(
      { error: "Razorpay is not configured on the server." },
      { status: 503 },
    );
  }

  try {
    const order = await razorpay.orders.create({
      amount: plan.amountPaise,
      currency: RAZORPAY_CURRENCY,
      receipt: `lapeace_${plan.id}_${randomUUID().replaceAll("-", "").slice(0, 12)}`,
      notes: { plan_id: plan.id, account_id: session.accountId },
    });

    return NextResponse.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId,
      plan_id: plan.id,
    });
  } catch (error) {
    const statusCode =
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      typeof error.statusCode === "number"
        ? error.statusCode
        : 500;
    return NextResponse.json(
      { error: statusCode === 401 ? "Razorpay authentication failed." : "Unable to create payment order." },
      { status: statusCode === 401 ? 401 : 500 },
    );
  }
}
