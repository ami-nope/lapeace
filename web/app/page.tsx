import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, LockKeyhole, Radio, ShieldCheck, Zap } from "lucide-react";
import { RazorpayCheckout } from "@/components/razorpay-checkout";
import { DATA_PLANS, SUBSCRIPTION_PLANS } from "@/lib/razorpay";

export const metadata: Metadata = {
  title: "LaPeace — private internet, clearly measured",
  description: "A fast, transparent VPN with simple plans and visible usage.",
};

const highlights = [
  ["01", "Private by default", "A clean encrypted route for the devices you actually use."],
  ["02", "Usage you can see", "Clear transfer totals, speed ceilings, and honest activation windows."],
  ["03", "A link that stays simple", "No cluttered tiers. Choose a pass, sign in, and get moving."],
];

function loginFor(next: string) {
  return "/login?next=" + encodeURIComponent(next);
}

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#030504] text-[#e8fffb]">
      <div className="relative border-b border-[#183633]">
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-8">
          <header className="flex h-[68px] items-center justify-between border-b border-[#132825]">
            <Link href="/" className="group flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center border border-[#68ffe0] text-sm text-[#68ffe0] transition-transform duration-300 group-hover:rotate-90">L</span>
              <span className="text-[11px] font-medium tracking-[0.2em] text-[#e8fffb]">LAPEACE</span>
            </Link>
            <nav className="flex items-center gap-4 text-[10px] tracking-[0.12em] text-[#7fa9a4] sm:gap-7">
              <a href="#plans" className="transition-colors hover:text-[#68ffe0]">PLANS</a>
              <a href="#why" className="hidden transition-colors hover:text-[#68ffe0] sm:inline">WHY LAPEACE</a>
              <Link href="/login" className="border border-[#28564f] px-3 py-2 text-[#c4e2dc] transition-colors hover:border-[#68ffe0] hover:text-[#68ffe0]">SIGN IN</Link>
            </nav>
          </header>

          <section className="grid gap-12 py-20 sm:py-28 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-20">
            <div className="animate-rise">
              <div className="mb-6 flex items-center gap-2 text-[10px] tracking-[0.16em] text-[#68ffe0]">
                <span className="status-dot" />
                PRIVATE ROUTE / READY
              </div>
              <h1 className="max-w-3xl text-5xl font-medium leading-[0.98] tracking-[-0.06em] text-[#f0fffc] sm:text-7xl">
                Your internet,<br /><span className="text-[#68ffe0]">with room to breathe.</span>
              </h1>
              <p className="mt-7 max-w-xl text-sm leading-7 text-[#8eb6b0] sm:text-base">
                LaPeace is a focused VPN for people who want a private route,
                straightforward plans, and usage that never hides behind fine print.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#plans" className="inline-flex h-11 items-center gap-2 bg-[#68ffe0] px-5 text-[10px] font-medium tracking-[0.14em] text-[#03100d] transition-transform hover:-translate-y-0.5 hover:bg-[#a5ffed]">
                  FIND YOUR PLAN <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link href="/login" className="inline-flex h-11 items-center border border-[#28564f] px-5 text-[10px] tracking-[0.14em] text-[#c4e2dc] transition-colors hover:border-[#68ffe0] hover:text-[#68ffe0]">
                  CUSTOMER PORTAL
                </Link>
              </div>
              <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[9px] tracking-[0.08em] text-[#6b938d]">
                <span className="flex items-center gap-2"><Check className="h-3 w-3 text-[#68ffe0]" /> OBSERVED USAGE</span>
                <span className="flex items-center gap-2"><Check className="h-3 w-3 text-[#68ffe0]" /> NO HIDDEN CAPS</span>
                <span className="flex items-center gap-2"><Check className="h-3 w-3 text-[#68ffe0]" /> HUMAN SUPPORT</span>
              </div>
            </div>

            <div className="animate-rise-delay relative border border-[#28564f] bg-[#070b0a] p-5 shadow-[12px_12px_0_#0c201d]">
              <div className="mb-7 flex items-center justify-between border-b border-[#183633] pb-3 text-[9px] tracking-[0.14em]">
                <span className="text-[#7fa9a4]">LAPEACE / LINK STATUS</span>
                <span className="flex items-center gap-2 text-[#68ffe0]"><span className="status-dot" /> ONLINE</span>
              </div>
              <div className="relative overflow-hidden border border-[#183633] bg-[#030504] p-5">
                <div className="signal-line" aria-hidden="true" />
                <div className="relative">
                  <p className="text-[9px] tracking-[0.16em] text-[#6b938d]">THE PRIVATE NETWORK, WITHOUT THE THEATRE</p>
                  <p className="mt-5 max-w-sm text-2xl leading-tight tracking-[-0.04em] text-[#e8fffb]">A calmer route for work, play, and everything between.</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-[9px]">
                <div className="border border-[#183633] p-3"><p className="text-[#6b938d]">ROUTE</p><p className="mt-2 text-[#c4e2dc]">AWG</p></div>
                <div className="border border-[#183633] p-3"><p className="text-[#6b938d]">POLICY</p><p className="mt-2 text-[#c4e2dc]">VISIBLE</p></div>
                <div className="border border-[#183633] p-3"><p className="text-[#6b938d]">LATENCY</p><p className="mt-2 text-[#68ffe0]">CLEAN</p></div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section id="why" className="border-b border-[#132825] bg-[#050807]">
        <div className="mx-auto grid max-w-7xl gap-px bg-[#183633] px-4 sm:grid-cols-3 sm:px-8">
          {highlights.map(([number, title, text]) => (
            <article key={number} className="bg-[#050807] px-1 py-8 transition-colors hover:bg-[#08100e] sm:px-5">
              <p className="text-[10px] tracking-[0.16em] text-[#68ffe0]">{number}</p>
              <h2 className="mt-5 text-sm text-[#e8fffb]">{title}</h2>
              <p className="mt-3 max-w-xs text-[10px] leading-6 text-[#729a94]">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-7xl px-4 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mono-label text-[#68ffe0]">Choose your bandwidth</p>
            <h2 className="mt-3 max-w-2xl text-3xl tracking-[-0.05em] text-[#f0fffc] sm:text-5xl">Simple plans. A better kind of online.</h2>
          </div>
          <p className="max-w-xs text-[10px] leading-5 text-[#729a94]">Create your account first. Payment and plan activation stay attached to your customer portal.</p>
        </div>

        <div className="mt-10 grid gap-3 lg:grid-cols-4">
          <article className="border border-[#28564f] bg-[#070b0a] p-5 transition-transform hover:-translate-y-1">
            <div className="flex items-center justify-between"><p className="mono-label">FREE START</p><ShieldCheck className="h-4 w-4 text-[#68ffe0]" aria-hidden="true" /></div>
            <p className="mt-7 text-4xl tracking-[-0.05em] text-[#f0fffc]">100 MB</p>
            <p className="mt-2 text-[10px] text-[#729a94]">TRY THE ROUTE / ONE DEVICE</p>
            <p className="mt-6 border-y border-[#183633] py-3 text-[10px] text-[#c4e2dc]">10 Mbps up / down</p>
            <Link href={loginFor("/overview")} className="mt-7 inline-flex h-9 w-full items-center justify-center border border-[#28564f] text-[10px] tracking-[0.1em] text-[#68ffe0] transition-colors hover:border-[#68ffe0]">CREATE ACCOUNT</Link>
          </article>

          {Object.values(DATA_PLANS).map((plan, index) => (
            <article key={plan.id} className={index === 1 ? "border border-[#68ffe0] bg-[#0a1513] p-5 transition-transform hover:-translate-y-1" : "border border-[#183633] bg-[#070b0a] p-5 transition-transform hover:-translate-y-1"}>
              <div className="flex items-center justify-between"><p className="mono-label">PREPAID / {plan.quota}</p><Zap className="h-4 w-4 text-[#68ffe0]" aria-hidden="true" /></div>
              <p className="mt-7 text-4xl tracking-[-0.05em] text-[#f0fffc]">₹{plan.amountPaise / 100}</p>
              <div className="mt-5 space-y-2 border-y border-[#183633] py-4 text-[10px] text-[#9ec5be]"><p>{plan.quota} transfer</p><p>{plan.speed}</p><p>Activation up to 10 min</p></div>
              <div className="mt-5"><RazorpayCheckout planId={plan.id} planName={plan.name} /></div>
            </article>
          ))}
        </div>

        <div className="mt-20 flex flex-wrap items-end justify-between gap-5">
          <div><p className="mono-label text-[#68ffe0]">For regular routes</p><h2 className="mt-3 text-3xl tracking-[-0.05em] text-[#f0fffc] sm:text-4xl">Stay connected month to month.</h2></div>
          <Radio className="h-6 w-6 text-[#68ffe0]" aria-hidden="true" />
        </div>
        <div className="mt-8 grid gap-3 lg:grid-cols-2">
          {Object.values(SUBSCRIPTION_PLANS).map((plan, index) => (
            <article key={plan.id} className={index === 1 ? "border border-[#68ffe0] bg-[#0a1513] p-5" : "border border-[#183633] bg-[#070b0a] p-5"}>
              <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mono-label">{plan.name}</p><p className="mt-3 text-3xl text-[#f0fffc]">₹{plan.amountMonthly}<span className="text-sm text-[#729a94]"> / month</span></p></div><span className="border border-[#28564f] px-2 py-1 text-[9px] text-[#68ffe0]">{plan.monthlyQuota}</span></div>
              <div className="mt-5 grid gap-2 border-y border-[#183633] py-4 text-[10px] text-[#9ec5be] sm:grid-cols-3"><p>DAILY: {plan.dailyQuota}</p><p>RESERVE: {plan.emergencyData}</p><p>SPEED: {plan.speed}</p></div>
              <p className="mt-4 text-[10px] leading-5 text-[#729a94]">Monthly activation is prepared in your account and completed by the LaPeace team.</p>
              <Link href={loginFor("/billing?plan=" + plan.id)} className="mt-5 inline-flex h-9 items-center gap-2 border border-[#28564f] px-3 text-[10px] tracking-[0.1em] text-[#68ffe0] transition-colors hover:border-[#68ffe0]">REQUEST ACTIVATION <ArrowUpRight className="h-3 w-3" /></Link>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#132825] bg-[#020303]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-7 text-[9px] tracking-[0.08em] text-[#5f8780] sm:px-8">
          <span>LAPEACE / PRIVATE NETWORK</span><span className="flex items-center gap-2"><LockKeyhole className="h-3 w-3" /> USAGE VISIBLE / ROUTING CONTROLLED</span>
        </div>
      </footer>
    </main>
  );
}
