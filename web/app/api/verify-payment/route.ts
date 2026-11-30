import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/session";
import { verifyRazorpaySignature } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

function paymentField(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 256;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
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

  return NextResponse.json({
    success: true,
    verified: true,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
  });
}
