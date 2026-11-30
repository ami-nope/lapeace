import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";

export const RAZORPAY_CURRENCY = "INR";

export const DATA_PLANS = {
  data_10gb: {
    id: "data_10gb",
    name: "10 GB data pass",
    amountPaise: 12_000,
    label: "₹120",
    quota: "10 GB",
    speed: "5 Mbps up / down",
  },
  data_30gb: {
    id: "data_30gb",
    name: "30 GB data pass",
    amountPaise: 30_000,
    label: "₹300",
    quota: "30 GB",
    speed: "5 Mbps up / down",
  },
  data_50gb: {
    id: "data_50gb",
    name: "50 GB data pass",
    amountPaise: 60_000,
    label: "₹600",
    quota: "50 GB",
    speed: "5 Mbps up / down",
  },
} as const;

export type DataPlanId = keyof typeof DATA_PLANS;

export function getDataPlan(planId: unknown) {
  if (typeof planId !== "string") return null;
  return Object.hasOwn(DATA_PLANS, planId)
    ? DATA_PLANS[planId as DataPlanId]
    : null;
}

function configuredCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export function publicRazorpayKeyId(): string | null {
  return (
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
    process.env.RAZORPAY_KEY_ID?.trim() ||
    null
  );
}

export function createRazorpayClient(): Razorpay | null {
  const credentials = configuredCredentials();
  if (!credentials) return null;
  return new Razorpay({
    key_id: credentials.keyId,
    key_secret: credentials.keySecret,
  });
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  suppliedSignature: string,
): boolean {
  const credentials = configuredCredentials();
  if (!credentials) return false;

  const expectedSignature = createHmac("sha256", credentials.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const expected = Buffer.from(expectedSignature, "utf8");
  const supplied = Buffer.from(suppliedSignature, "utf8");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
