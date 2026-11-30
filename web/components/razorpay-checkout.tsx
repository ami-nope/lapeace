"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { DataPlanId } from "@/lib/razorpay";

interface RazorpayOrderResponse {
  order_id: string;
  amount: number;
  currency: string;
  key_id: string;
}

export function RazorpayCheckout({
  planId,
  planName,
}: {
  planId: DataPlanId;
  planName: string;
}) {
  const router = useRouter();
  const [scriptReady, setScriptReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (window.Razorpay) {
      setScriptReady(true);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    const script = existing ?? document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => setMessage("Razorpay checkout could not be loaded.");
    if (!existing) document.body.appendChild(script);
  }, []);

  async function startCheckout() {
    setBusy(true);
    setMessage("");
    try {
      const orderResponse = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const orderResult = (await orderResponse.json()) as
        | RazorpayOrderResponse
        | { error?: string };
      if (!orderResponse.ok || !("order_id" in orderResult)) {
        setMessage("error" in orderResult ? orderResult.error ?? "Unable to start payment." : "Unable to start payment.");
        return;
      }

      if (!window.Razorpay) {
        setMessage("Razorpay checkout is unavailable. Refresh and try again.");
        return;
      }

      const checkout = new window.Razorpay({
        key: orderResult.key_id,
        amount: orderResult.amount,
        currency: orderResult.currency,
        name: "LaPeace",
        description: planName,
        order_id: orderResult.order_id,
        theme: { color: "#61f3d5" },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setMessage("Payment cancelled.");
          },
        },
        handler: async (payment) => {
          try {
            const verificationResponse = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payment),
            });
            const verification = (await verificationResponse.json()) as {
              error?: string;
              verified?: boolean;
            };
            setMessage(
              verificationResponse.ok && verification.verified
                ? "Payment verified. Your data pass is ready for activation."
                : verification.error ?? "Payment verification failed.",
            );
            if (verificationResponse.ok && verification.verified) {
              router.replace("/billing/success");
            }
          } catch {
            setMessage("Payment verification service is unavailable.");
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on("payment.failed", (payment) => {
        setBusy(false);
        setMessage(payment.error?.description ?? "Payment failed. Please try again.");
      });
      checkout.open();
    } catch {
      setBusy(false);
      setMessage("Payment service is unavailable.");
    }
  }

  return (
    <div>
      <Button disabled={!scriptReady || busy} onClick={() => void startCheckout()}>
        {busy ? "Processing..." : scriptReady ? "Buy with Razorpay" : "Loading checkout..."}
      </Button>
      <p aria-live="polite" className="mt-2 min-h-4 text-[9px] text-[#d8a64e]">
        {message}
      </p>
    </div>
  );
}
