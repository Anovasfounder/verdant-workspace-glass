import "server-only";

// Quicklee's own Razorpay keys, and whether they are test keys. Lives under db/ because asUser tells
// the database which purchases count (app.test_keys); server/razorpay.ts re-exports it, so this
// stays the one place that decides test or live.
export const razorpay = () => {
  const id = process.env["RAZORPAY_KEY_ID"]?.trim() || undefined, secret = process.env["RAZORPAY_KEY_SECRET"]?.trim() || undefined;
  return id && secret ? { id, secret, test: !id.startsWith("rzp_live_") } : null;
};
