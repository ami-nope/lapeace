import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ChevronLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "PAYMENT RECEIVED // LAPEACE",
  description: "LaPeace payment confirmation.",
};

export default function BillingSuccessPage() {
  return (
    <main className="terminal-grid flex min-h-screen items-center justify-center px-4 py-10">
      <section className="panel w-full max-w-xl border-[#28585f] bg-[#0b191c] p-6 sm:p-8">
        <div className="flex h-10 w-10 items-center justify-center border border-[#61f3d5] text-[#61f3d5]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mono-label mt-7 text-[#61f3d5]">Razorpay / verification complete</p>
        <h1 className="mt-2 text-2xl tracking-[-0.03em] text-[#e6fffb]">Your payment details checked out.</h1>
        <p className="mt-4 text-[11px] leading-6 text-[#8db8b9]">
          The payment signature was verified by LaPeace. Your plan is now ready for
          account activation; peer assignment and VPN policy sync are handled by the
          LaPeace control plane.
        </p>
        <div className="mt-6 border-y border-[#174048] py-4 text-[10px] leading-6 text-[#6d9a9d]">
          <p>STATUS <span className="text-[#61f3d5]">PAYMENT VERIFIED</span></p>
          <p>NEXT <span className="text-[#d7f7f2]">ACCOUNT / PEER ACTIVATION</span></p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/login" className="inline-flex h-8 items-center justify-center bg-[#61f3d5] px-3 text-[10px] text-[#061214] hover:bg-[#91ffe8]">
            OPEN ACCOUNT
          </Link>
          <Link href="/" className="inline-flex h-8 items-center gap-2 border border-[#28585f] px-3 text-[10px] text-[#b2d4d1] hover:border-[#61f3d5] hover:text-[#61f3d5]">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> HOME
          </Link>
        </div>
      </section>
    </main>
  );
}
