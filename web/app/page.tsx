import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Gauge,
  LockKeyhole,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { RazorpayCheckout } from "@/components/razorpay-checkout";
import { DATA_PLANS, SUBSCRIPTION_PLANS } from "@/lib/razorpay";

export const metadata: Metadata = {
  title: "LAPEACE // PRIVATE NETWORK",
  description: "A measured VPN with transparent data plans and visible usage.",
};

const features = [
  {
    icon: Gauge,
    label: "QUOTA YOU CAN SEE",
    text: "Daily and monthly limits are visible, sampled from the VPN counters, and enforced at the network edge.",
  },
  {
    icon: LockKeyhole,
    label: "PRIVATE BY DEFAULT",
    text: "One assigned profile per device, controlled access, and no mystery dashboard pretending to be security.",
  },
  {
    icon: Radio,
    label: "A LINK THAT STAYS HONEST",
    text: "Predictable speed ceilings and a clear activation window keep the experience usable and understandable.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#071013] text-[#d7f7f2]">
      <div className="terminal-grid relative">
        <div className="scanline pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-8">
          <header className="flex h-16 items-center justify-between border-b border-[#174048]">
            <Link href="/" className="flex items-center gap-3 text-[11px] tracking-[0.18em]">
              <span className="flex h-8 w-8 items-center justify-center border border-[#61f3d5] text-sm text-[#61f3d5]">L</span>
              <span>LAPEACE <span className="text-[#6d9a9d]">// PRIVATE NETWORK</span></span>
            </Link>
            <nav className="flex items-center gap-4 text-[10px] text-[#79a6a8] sm:gap-7">
              <a href="#plans" className="hover:text-[#61f3d5]">PLANS</a>
              <a href="#system" className="hidden hover:text-[#61f3d5] sm:inline">HOW IT WORKS</a>
              <Link href="/login" className="border border-[#28585f] px-3 py-1.5 hover:border-[#61f3d5] hover:text-[#61f3d5]">SIGN IN</Link>
            </nav>
          </header>

          <section className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <div className="mb-5 flex items-center gap-2 text-[10px] tracking-[0.14em] text-[#61f3d5]">
                <span className="status-dot" />
                ROUTE STATUS // READY
              </div>
              <h1 className="max-w-4xl text-4xl leading-[1.08] tracking-[-0.04em] text-[#e6fffb] sm:text-6xl lg:text-7xl">
                Private internet, with a hard ceiling.
              </h1>
              <p className="mt-6 max-w-xl text-sm leading-7 text-[#8db8b9] sm:text-base">
                LaPeace is a measured VPN for people who want a clean route, a visible quota,
                and a product that tells them what is happening.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#plans" className="inline-flex h-10 items-center gap-2 bg-[#61f3d5] px-4 text-[10px] font-medium tracking-[0.1em] text-[#061214] hover:bg-[#91ffe8]">
                  VIEW PLANS <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link href="/billing" className="inline-flex h-10 items-center border border-[#28585f] px-4 text-[10px] tracking-[0.1em] text-[#b2d4d1] hover:border-[#61f3d5] hover:text-[#61f3d5]">
                  BUY A DATA PASS
                </Link>
              </div>
            </div>

            <div className="relative border border-[#28585f] bg-[#0b191c] p-4 sm:p-5">
              <div className="absolute right-0 top-0 h-16 w-16 border-l border-b border-[#28585f]" aria-hidden="true" />
              <div className="flex items-center justify-between border-b border-[#174048] pb-3 text-[10px]">
                <span className="text-[#79a6a8]">LAPEACE / LINK MONITOR</span>
                <span className="text-[#61f3d5]">ONLINE</span>
              </div>
              <div className="grid gap-3 py-6 sm:grid-cols-2">
                <div className="border border-[#174048] bg-[#071013] p-3">
                  <p className="mono-label">ROUTING</p>
                  <p className="mt-2 text-lg text-[#e6fffb]">AWG + WARP</p>
                  <p className="mt-1 text-[9px] text-[#6d9a9d]">CONTROLLED PRIVATE LINK</p>
                </div>
                <div className="border border-[#174048] bg-[#071013] p-3">
                  <p className="mono-label">POLICY</p>
                  <p className="mt-2 text-lg text-[#e6fffb]">VISIBLE</p>
                  <p className="mt-1 text-[9px] text-[#6d9a9d]">COUNTERS / QUOTAS / SPEEDS</p>
                </div>
              </div>
              <div className="border-t border-[#174048] pt-3 text-[9px] leading-5 text-[#6d9a9d]">
                <p>HANDSHAKE <span className="text-[#b2d4d1]">STABLE</span></p>
                <p>DATA PLANE <span className="text-[#b2d4d1]">OBSERVED</span></p>
                <p>RESTRICTION MODEL <span className="text-[#b2d4d1]">EDGE POLICY</span></p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section id="system" className="border-y border-[#174048] bg-[#091619]">
        <div className="mx-auto grid max-w-7xl gap-px bg-[#174048] px-4 sm:grid-cols-3 sm:px-8">
          {features.map(({ icon: Icon, label, text }) => (
            <article key={label} className="bg-[#091619] px-1 py-8 sm:px-5">
              <Icon className="h-4 w-4 text-[#61f3d5]" aria-hidden="true" />
              <p className="mt-4 text-[10px] tracking-[0.12em] text-[#b2d4d1]">{label}</p>
              <p className="mt-3 max-w-sm text-[11px] leading-6 text-[#6d9a9d]">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono-label text-[#61f3d5]">Plans / 01</p>
            <h2 className="mt-2 text-2xl tracking-[-0.03em] text-[#e6fffb] sm:text-4xl">Start small. Scale when you need to.</h2>
          </div>
          <p className="max-w-xs text-right text-[10px] leading-5 text-[#6d9a9d]">All quotas are transfer totals. Speeds are symmetrical unless noted.</p>
        </div>

        <div className="mt-8 grid gap-3 lg:grid-cols-4">
          <article className="border border-[#28585f] bg-[#0b191c] p-4 lg:col-span-1">
            <div className="flex items-center justify-between">
              <p className="mono-label">STARTER</p>
              <ShieldCheck className="h-4 w-4 text-[#61f3d5]" aria-hidden="true" />
            </div>
            <p className="mt-5 text-3xl text-[#e6fffb]">100 MB</p>
            <p className="mt-2 text-[10px] text-[#6d9a9d]">FREE TRIAL / ONE DEVICE</p>
            <p className="mt-3 text-[10px] text-[#8db8b9]">10 Mbps up / down</p>
            <Link href="/login" className="mt-8 inline-flex h-8 w-full items-center justify-center border border-[#28585f] text-[10px] text-[#61f3d5] hover:border-[#61f3d5]">GET STARTED</Link>
          </article>

          {Object.values(DATA_PLANS).map((plan) => (
            <article key={plan.id} className="border border-[#174048] bg-[#0b191c] p-4">
              <p className="mono-label">PREPAID / {plan.quota}</p>
              <p className="mt-5 text-3xl text-[#e6fffb]">{plan.label}</p>
              <div className="mt-4 space-y-2 border-y border-[#174048] py-3 text-[10px] text-[#8db8b9]">
                <p>{plan.quota} TRANSFER</p>
                <p>{plan.speed.toUpperCase()}</p>
                <p>ACTIVATION UP TO 10 MIN</p>
              </div>
              <div className="mt-4">
                <RazorpayCheckout planId={plan.id} planName={plan.name} />
              </div>
            </article>
          ))}
        </div>

        <div className="mt-16 flex items-end justify-between gap-4">
          <div>
            <p className="mono-label text-[#61f3d5]">Plans / 02</p>
            <h2 className="mt-2 text-2xl tracking-[-0.03em] text-[#e6fffb] sm:text-4xl">For a link you use every day.</h2>
          </div>
          <span className="hidden text-[9px] text-[#6d9a9d] sm:inline">MONTHLY / RECURRING ACCESS</span>
        </div>
        <div className="mt-8 grid gap-3 lg:grid-cols-2">
          {Object.values(SUBSCRIPTION_PLANS).map((plan, index) => (
            <article key={plan.id} className={`border p-5 ${index === 1 ? "border-[#61f3d5] bg-[#0d2021]" : "border-[#174048] bg-[#0b191c]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="mono-label">{plan.name}</p>
                  <p className="mt-3 text-3xl text-[#e6fffb]">₹{plan.amountMonthly}<span className="text-sm text-[#6d9a9d]"> / month</span></p>
                </div>
                <span className="border border-[#28585f] px-2 py-1 text-[9px] text-[#61f3d5]">{plan.monthlyQuota}</span>
              </div>
              <div className="mt-5 grid gap-2 border-y border-[#174048] py-4 text-[10px] text-[#8db8b9] sm:grid-cols-3">
                <p>DAILY: {plan.dailyQuota}</p>
                <p>EMERGENCY: {plan.emergencyData}</p>
                <p>SPEED: {plan.speed}</p>
              </div>
              <p className="mt-4 text-[10px] leading-5 text-[#6d9a9d]">Recurring activation and emergency-data claims are tied to your LaPeace account policy.</p>
              <Link href="/login" className="mt-5 inline-flex h-8 items-center border border-[#28585f] px-3 text-[10px] text-[#61f3d5] hover:border-[#61f3d5]">REQUEST ACTIVATION</Link>
            </article>
          ))}
        </div>
        <p className="mt-4 text-[9px] leading-5 text-[#6d9a9d]">Monthly subscriptions need Razorpay Subscription plan IDs and webhook fulfillment before recurring purchase can be enabled.</p>
      </section>

      <footer className="border-t border-[#174048] bg-[#061012]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[9px] text-[#6d9a9d] sm:px-8">
          <span>LAPEACE // PRIVATE NETWORK</span>
          <span>USAGE VISIBLE · ROUTING CONTROLLED · SUPPORT HUMAN</span>
        </div>
      </footer>
    </main>
  );
}
