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

let razorpayScriptPromise: Promise<void> | null = null;

function loadRazorpayScript(): Promise<void> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve();
  }
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    const script = existing ?? document.createElement("script");
    let timeout: number | undefined;

    const cleanup = () => {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
    const handleLoad = () => {
      cleanup();
      if (window.Razorpay) {
        resolve();
      } else {
        reject(new Error("Razorpay checkout loaded without its API."));
      }
    };
    const handleError = () => {
      cleanup();
      reject(new Error("Razorpay checkout could not be loaded."));
    };

    script.addEventListener("load", handleLoad, { once: true });
    script.addEventListener("error", handleError, { once: true });
    timeout = window.setTimeout(handleError, 10_000);

    if (!existing) {
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }).catch((error) => {
    razorpayScriptPromise = null;
    throw error;
  });

  return razorpayScriptPromise;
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
    let cancelled = false;
    void loadRazorpayScript()
      .then(() => {
        if (!cancelled) setScriptReady(true);
      })
      .catch(() => {
        if (!cancelled) setMessage("Razorpay checkout could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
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
      if (orderResponse.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/billing?plan=${planId}`)}`);
        return;
      }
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
        {busy ? "Opening secure checkout..." : scriptReady ? `Continue with ${planName}` : "Preparing checkout..."}
      </Button>
      <p aria-live="polite" className="mt-2 min-h-4 text-[9px] text-[#d8a64e]">
        {message}
      </p>
    </div>
  );
}
