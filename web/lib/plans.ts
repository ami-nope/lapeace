export type PlanId = "ignite" | "spark" | "blaze" | "nova" | "orbit" | "zenith";
export type PlanKind = "trial" | "prepaid" | "monthly";

const MB = 1_000_000;
const GB = 1_000_000_000;

export const PLAN_CATALOG = {
  ignite: {
    id: "ignite",
    name: "Ignite",
    kind: "trial",
    description: "Free trial",
    quotaLabel: "100 MB per device",
    quotaBytes: 100 * MB,
    planQuotaBytes: 100 * MB,
    dailyQuotaBytes: null,
    monthlyQuotaBytes: null,
    emergencyQuotaBytes: null,
    uploadLimitMbps: 10,
    downloadLimitMbps: 10,
    priceLabel: "Free",
    pricePaise: 0,
  },
  spark: {
    id: "spark",
    name: "Spark",
    kind: "prepaid",
    description: "Prepaid pack",
    quotaLabel: "10 GB",
    quotaBytes: 10 * GB,
    planQuotaBytes: 10 * GB,
    dailyQuotaBytes: null,
    monthlyQuotaBytes: null,
    emergencyQuotaBytes: null,
    uploadLimitMbps: 10,
    downloadLimitMbps: 10,
    priceLabel: "₹120",
    pricePaise: 12_000,
  },
  blaze: {
    id: "blaze",
    name: "Blaze",
    kind: "prepaid",
    description: "Prepaid pack",
    quotaLabel: "30 GB",
    quotaBytes: 30 * GB,
    planQuotaBytes: 30 * GB,
    dailyQuotaBytes: null,
    monthlyQuotaBytes: null,
    emergencyQuotaBytes: null,
    uploadLimitMbps: 10,
    downloadLimitMbps: 10,
    priceLabel: "₹300",
    pricePaise: 30_000,
  },
  nova: {
    id: "nova",
    name: "Nova",
    kind: "prepaid",
    description: "Prepaid pack",
    quotaLabel: "50 GB",
    quotaBytes: 50 * GB,
    planQuotaBytes: 50 * GB,
    dailyQuotaBytes: null,
    monthlyQuotaBytes: null,
    emergencyQuotaBytes: null,
    uploadLimitMbps: 10,
    downloadLimitMbps: 15,
    priceLabel: "₹600",
    pricePaise: 60_000,
  },
  orbit: {
    id: "orbit",
    name: "Orbit",
    kind: "monthly",
    description: "Monthly",
    quotaLabel: "100 GB / month",
    planQuotaBytes: null,
    quotaBytes: 100 * GB,
    dailyQuotaBytes: 3 * GB,
    monthlyQuotaBytes: 100 * GB,
    emergencyQuotaBytes: 10 * GB,
    uploadLimitMbps: 13,
    downloadLimitMbps: 13,
    priceLabel: "₹350 / month",
    pricePaise: 35_000,
  },
  zenith: {
    id: "zenith",
    name: "Zenith",
    kind: "monthly",
    description: "Monthly",
    quotaLabel: "180 GB / 30 days",
    planQuotaBytes: null,
    quotaBytes: 180 * GB,
    dailyQuotaBytes: 5 * GB,
    monthlyQuotaBytes: 180 * GB,
    emergencyQuotaBytes: 30 * GB,
    uploadLimitMbps: 15,
    downloadLimitMbps: 15,
    priceLabel: "₹500 / month",
    pricePaise: 50_000,
  },
} as const satisfies Record<PlanId, object>;

export function getPlan(planId: unknown) {
  if (typeof planId !== "string") return null;
  return Object.hasOwn(PLAN_CATALOG, planId)
    ? PLAN_CATALOG[planId as PlanId]
    : null;
}

export function isPlanId(value: unknown): value is PlanId {
  return getPlan(value) !== null;
}
