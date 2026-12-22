import type { Checkout } from "@/app/actions/billing";

interface Response {
  razorpay_payment_id: string;
  razorpay_signature: string;
}
type Ctor = new (options: Record<string, unknown>) => {
  open: () => void;
  on: (event: "payment.failed", listener: () => void) => void;
};

let script: Promise<void> | null = null;
const load = () =>
  (script ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => {
      script = null;
      s.remove();
      reject(new Error("checkout.js didn't load"));
    };
    document.head.append(s);
  }));

// Razorpay lets the buyer retry inside Checkout. A failed attempt only becomes
// the final outcome if they dismiss the window without a later success.
export async function payWithRazorpay(
  c: Checkout,
  description: string,
): Promise<
  { id: string; payment: string; signature: string } | "failed" | null
> {
  // Pages other than the workspace are cross-origin isolated (src/proxy.ts), and a page keeps the
  // headers it was first loaded with through in-app navigation (e.g. sign-in → workspace). Razorpay
  // can't load in an isolated page, so reload into the workspace's own headers first.
  if (self.crossOriginIsolated) {
    location.reload();
    return null;
  }
  await load();
  const Razorpay = (window as unknown as { Razorpay: Ctor }).Razorpay;
  return new Promise((resolve) => {
    let failed = false;
    const widget = new Razorpay({
      key: c.key,
      ...(c.id.startsWith("sub_")
        ? { subscription_id: c.id }
        : { order_id: c.id, amount: c.amount, currency: "INR" }),
      name: "Quicklee",
      description,
      prefill: { email: c.email },
      handler: (r: Response) =>
        resolve({
          id: c.id,
          payment: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve(failed ? "failed" : null) },
    });
    widget.on("payment.failed", () => {
      failed = true;
    });
    widget.open();
  });
}
