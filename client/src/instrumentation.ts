// Next.js calls onRequestError when a page, server action or API route throws on the server:
// email the founders (src/server/error-alerts.ts; at most once per kind of error every 6 hours).
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env["NEXT_RUNTIME"] !== "nodejs") return;
  const e = err as { name?: string; message?: string; digest?: string };
  const { reportError } = await import("./server/error-alerts");
  await reportError({ where: "server", path: request.path, method: request.method, ...(e.name ? { name: e.name } : {}), ...(e.message ? { message: e.message } : {}), ...(e.digest ? { digest: e.digest } : {}) });
};
