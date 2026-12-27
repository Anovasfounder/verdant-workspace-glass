import { useEffect, useState } from "react";
import {
  billingAction,
  confirmPlanAction,
  startPlanAction,
} from "@/app/actions/billing";
import { chargeOf, type Cycle, type SitePlan } from "@/data/pricing";
import { payWithRazorpay } from "@/lib/razorpay-checkout";
import { subscriptionStore } from "@/lib/session";

type Outcome = "active" | "failed" | "closed" | "pending" | "unavailable";
export type PurchaseResult = {
  status: Outcome;
  plan: SitePlan;
  cycle: Cycle;
  amount: number;
  purchase?: string;
  detail?: string;
  mode: "demo" | "test" | "live";
};

export function usePurchase(live: boolean) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PurchaseResult | null>(null);
  /** `coupon`: a code already checked with checkCouponAction; the server checks it again. */
  const pay = async (plan: SitePlan, cycle: Cycle, coupon?: { code: string; amount: number } | null) => {
    if (busy || result) return;
    setBusy(true);
    const base: PurchaseResult = {
      status: "unavailable",
      plan,
      cycle,
      amount: coupon?.amount ?? chargeOf(plan, cycle),
      mode: live ? "live" : "demo",
    };
    try {
      if (!live) {
        const ends = new Date();
        ends.setMonth(ends.getMonth() + (cycle === "monthly" ? 1 : 12));
        subscriptionStore.set(() => ({
          plan: plan.id,
          cycle,
          renews: ends.toISOString().slice(0, 10),
        }));
        setResult({ ...base, status: "active" });
        return;
      }
      const started = await startPlanAction({ plan: plan.id, cycle, ...(coupon && { coupon: coupon.code }) });
      if ("error" in started) {
        setResult({ ...base, detail: started.error });
        return;
      }
      const { checkout } = started;
      base.purchase = checkout.id;
      base.amount = checkout.amount;
      base.mode = checkout.key.startsWith("rzp_test_") ? "test" : "live";
      if (checkout.free) {
        setResult({ ...base, status: "active" }); // ₹0: already switched on, nothing to pay
        return;
      }
      const response = await payWithRazorpay(
        checkout,
        `${plan.name} · ${cycle}`,
      );
      if (!response || response === "failed") {
        setResult({
          ...base,
          status: response === "failed" ? "failed" : "closed",
        });
        return;
      }
      const confirmed = await confirmPlanAction(response).catch(() => false);
      setResult({ ...base, status: confirmed ? "active" : "pending" });
    } catch {
      setResult({
        ...base,
        detail: "Checkout couldn’t open. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  // Match the exact purchase. A previous subscription to this plan can still be active.
  useEffect(() => {
    if (result?.status !== "pending" || !result.purchase) return;
    const pending = result;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      const state = await billingAction().catch(() => null);
      if (cancelled) return;
      if (state?.current?.id === pending.purchase) {
        setResult((previous) =>
          previous === pending ? { ...pending, status: "active" } : previous,
        );
      } else {
        timer = setTimeout(check, 8000);
      }
    }
    timer = setTimeout(check, 4000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [result]);
  return { busy, pay, result, clear: () => setResult(null) };
}
