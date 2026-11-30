import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { PLAN_CATALOG } from "@/lib/plans";

export const RAZORPAY_CURRENCY = "INR";

export const DATA_PLANS = {
  spark: {
    ...PLAN_CATALOG.spark,
    amountPaise: PLAN_CATALOG.spark.pricePaise,
    label: PLAN_CATALOG.spark.priceLabel,
    quota: PLAN_CATALOG.spark.quotaLabel,
    speed: "10 Mbps up / down",
  },
  blaze: {
    ...PLAN_CATALOG.blaze,
    amountPaise: PLAN_CATALOG.blaze.pricePaise,
    label: PLAN_CATALOG.blaze.priceLabel,
    quota: PLAN_CATALOG.blaze.quotaLabel,
    speed: "10 Mbps up / down",
  },
  nova: {
    ...PLAN_CATALOG.nova,
    amountPaise: PLAN_CATALOG.nova.pricePaise,
    label: PLAN_CATALOG.nova.priceLabel,
    quota: PLAN_CATALOG.nova.quotaLabel,
    speed: "15 Mbps down / 10 Mbps up",
  },
} as const;

export const SUBSCRIPTION_PLANS = {
  orbit: {
    ...PLAN_CATALOG.orbit,
    amountMonthly: 350,
    monthlyQuota: PLAN_CATALOG.orbit.quotaLabel,
    dailyQuota: "3 GB / day",
    emergencyData: "10 GB emergency",
    speed: "up to 13 Mbps",
  },
  zenith: {
    ...PLAN_CATALOG.zenith,
    amountMonthly: 500,
    monthlyQuota: PLAN_CATALOG.zenith.quotaLabel,
    dailyQuota: "5 GB / day",
    emergencyData: "30 GB emergency",
    speed: "up to 15 Mbps",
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
