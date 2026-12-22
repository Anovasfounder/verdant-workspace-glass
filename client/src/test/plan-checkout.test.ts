import { test, expect } from "bun:test";
import { payWithRazorpay } from "@/lib/razorpay-checkout";

test("checkout distinguishes dismissal, failure and a successful retry", async () => {
  type Options = {
    modal: { ondismiss: () => void };
    handler: (response: {
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => void;
  };
  let attempt: "closed" | "failed" | "retry" = "closed";
  const widget = class {
    constructor(private options: Options) {}
    fail = () => {};
    on(event: string, cb: () => void) {
      expect(event).toBe("payment.failed");
      this.fail = cb;
    }
    open() {
      if (attempt !== "closed") this.fail();
      if (attempt === "retry")
        this.options.handler({
          razorpay_payment_id: "pay_demo",
          razorpay_signature: "test",
        });
      this.options.modal.ondismiss();
    }
  };
  const globals = globalThis as typeof globalThis & { self?: Window };
  const previous = globals.self;
  Object.assign(globalThis, { self: window });
  Object.assign(window, { Razorpay: widget });
  const checkout = () =>
    payWithRazorpay(
      { id: "order_demo", key: "test", amount: 100, email: "" },
      "Demo",
    );
  try {
    const first = checkout();
    const script = document.querySelector<HTMLScriptElement>(
      'script[src*="checkout.razorpay.com"]',
    )!;
    script.dispatchEvent(new window.Event("load"));
    script.remove();
    expect(await first).toBeNull();
    attempt = "failed";
    expect(await checkout()).toBe("failed");
    attempt = "retry";
    expect(await checkout()).toEqual({
      id: "order_demo",
      payment: "pay_demo",
      signature: "test",
    });
  } finally {
    Reflect.deleteProperty(window, "Razorpay");
    if (previous) Object.assign(globalThis, { self: previous });
    else Reflect.deleteProperty(globals, "self");
  }
});
