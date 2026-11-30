import type { Metadata } from "next";
import Link from "next/link";
import { RazorpayCheckout } from "@/components/razorpay-checkout";
import { DATA_PLANS, SUBSCRIPTION_PLANS } from "@/lib/razorpay";

export const metadata: Metadata = {
  title: "Plans — LaPeace",
  description: "Prepaid LaPeace VPN data passes.",
};

export default function BillingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#030504] px-4 py-6 text-[#e8fffb] sm:px-8 sm:py-10">
      <div className="scanline pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-[#26382b] pb-4">
          <Link href="/" className="text-[11px] tracking-[0.12em] text-[#c5d5c7]">
            <span className="text-[#68ffe0]">LAPEACE</span> // PLANS
          </Link>
          <Link href="/login" className="text-[10px] text-[#718276] hover:text-[#68ffe0]">
            CUSTOMER SIGN IN
          </Link>
        </header>

        <section className="max-w-3xl py-14 sm:py-20">
          <p className="mono-label text-[#68ffe0]">Private access, simple plans</p>
          <h1 className="mt-3 text-3xl leading-tight text-[#c5d5c7] sm:text-5xl">
            Pick a route that fits the way you use the internet.
          </h1>
          <p className="mt-5 max-w-2xl text-[11px] leading-6 text-[#718276]">
            Create your LaPeace account first. Checkout is secured by Razorpay,
            verified on the server, and attached to your customer portal.
          </p>
        </section>

        <section aria-labelledby="plans-heading">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="mono-label">Prepaid data passes</p>
              <h2 id="plans-heading" className="mt-1 text-sm text-[#c5d5c7]">Choose your route</h2>
            </div>
            <span className="text-[9px] text-[#718276]">INR // ONE-TIME</span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {Object.values(DATA_PLANS).map((plan) => (
              <article key={plan.id} className="panel flex min-h-[250px] flex-col p-4">
                <p className="mono-label">{plan.quota} pass</p>
                <p className="mt-3 text-2xl text-[#68ffe0]">₹{plan.amountPaise / 100}</p>
                <div className="mt-4 space-y-2 border-y border-[#26382b] py-3 text-[10px] text-[#c5d5c7]">
                  <p>TRANSFER CAP: {plan.quota}</p>
                  <p>SPEED: {plan.speed}</p>
                  <p>ACTIVATION: UP TO 10 MINUTES</p>
                </div>
                <div className="mt-auto pt-4">
                  <RazorpayCheckout planId={plan.id} planName={plan.name} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-16" aria-labelledby="monthly-heading">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="mono-label">Monthly routes</p>
              <h2 id="monthly-heading" className="mt-1 text-sm text-[#c5d5c7]">For people who use the link every day</h2>
            </div>
            <span className="text-[9px] text-[#718276]">ACTIVATION REQUEST</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {Object.values(SUBSCRIPTION_PLANS).map((plan) => (
              <article key={plan.id} className="panel border-[#183633] bg-[#070b0a] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="mono-label">{plan.name}</p><p className="mt-3 text-2xl text-[#e8fffb]">₹{plan.amountMonthly}<span className="text-sm text-[#729a94]"> / month</span></p></div>
                  <span className="border border-[#28564f] px-2 py-1 text-[9px] text-[#68ffe0]">{plan.monthlyQuota}</span>
                </div>
                <div className="mt-4 grid gap-2 border-y border-[#183633] py-3 text-[10px] text-[#9ec5be] sm:grid-cols-3"><span>{plan.dailyQuota}</span><span>{plan.emergencyData}</span><span>{plan.speed}</span></div>
                <Link href="/overview" className="mt-4 inline-flex h-8 items-center border border-[#28564f] px-3 text-[10px] tracking-[0.1em] text-[#68ffe0] hover:border-[#68ffe0]">REQUEST ACTIVATION</Link>
              </article>
            ))}
          </div>
        </section>

        <p className="mt-6 border-t border-[#26382b] pt-3 text-[9px] leading-5 text-[#718276]">
          Every payment is tied to your signed-in account. Your VPN profile appears in
          the customer portal once peer activation is complete.
        </p>
      </div>
    </main>
  );
}
