import type { Metadata } from "next";
import Link from "next/link";
import { RazorpayCheckout } from "@/components/razorpay-checkout";
import { DATA_PLANS } from "@/lib/razorpay";

export const metadata: Metadata = {
  title: "PLANS // LAPEACE",
  description: "Prepaid LaPeace VPN data passes.",
};

export default function BillingPage() {
  return (
    <main className="terminal-grid relative min-h-screen overflow-hidden px-4 py-6 sm:px-8 sm:py-10">
      <div className="scanline pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-[#26382b] pb-4">
          <Link href="/billing" className="text-[11px] tracking-[0.12em] text-[#c5d5c7]">
            <span className="text-[#65d98a]">LAPEACE</span> // PRIVATE LINK
          </Link>
          <Link href="/login" className="text-[10px] text-[#718276] hover:text-[#65d98a]">
            ADMIN / ACCOUNT LOGIN
          </Link>
        </header>

        <section className="max-w-3xl py-14 sm:py-20">
          <p className="mono-label">Secure access, simple plans</p>
          <h1 className="mt-3 text-3xl leading-tight text-[#c5d5c7] sm:text-5xl">
            Private routing with usage you can understand.
          </h1>
          <p className="mt-5 max-w-2xl text-[11px] leading-6 text-[#718276]">
            Start with a prepaid data pass. Your payment is handled by Razorpay and
            verified server-side before access is activated.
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
                <p className="mt-3 text-2xl text-[#65d98a]">{plan.label}</p>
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

        <p className="mt-6 border-t border-[#26382b] pt-3 text-[9px] leading-5 text-[#718276]">
          Payment verification confirms the Razorpay transaction. VPN account and peer
          activation must still be completed by the configured LaPeace service.
        </p>
      </div>
    </main>
  );
}
