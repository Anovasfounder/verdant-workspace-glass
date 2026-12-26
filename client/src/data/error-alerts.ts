// Error alerts: what counts as "the same error" (one email per kind every 6 hours, app.error_alert in
// drizzle/0044_error_alerts.sql) and the words of the email. Only the error's name, its first line and the
// page's path (no query string) are used, so no one's data goes into an alert.

/** Errors that are normal and need no email: redirects, 404s, tabs opened before a deploy, people leaving mid-request. */
export function ignorable(e: { name?: string; message?: string; digest?: string }): boolean {
  const d = e.digest ?? "";
  const m = e.message ?? "";
  return (
    d.startsWith("NEXT_REDIRECT") || d.startsWith("NEXT_NOT_FOUND") || d.startsWith("NEXT_HTTP_ERROR_FALLBACK") || d === "DYNAMIC_SERVER_USAGE" ||
    /Failed to find Server Action|UnrecognizedActionError|was not found on the server/i.test(m) ||
    e.name === "AbortError" || /aborted|ECONNRESET|socket hang up/i.test(m) ||
    /ChunkLoadError|Loading chunk \S+ failed|Failed to fetch dynamically imported module/i.test(m)
  );
}

/** A path with ids and tokens taken out, so /c/abc123 and /c/def456 are one page. */
export function pagePattern(path: string): string {
  const p = (path.split(/[?#]/)[0] || "/").slice(0, 200);
  return p
    .split("/")
    .map((s) => (/^[0-9a-f-]{16,}$/i.test(s) || /\d{3,}/.test(s) || s.length > 24 ? ":id" : s))
    .join("/") || "/";
}

const firstLine = (s: string | undefined) => (s ?? "").split("\n")[0]!.trim().slice(0, 300);

/** Same name + same first line (numbers and ids blanked) + same page = the same error. */
export function errorSig(e: { name?: string; message?: string }, where: string, path: string): string {
  const msg = firstLine(e.message).replace(/[0-9a-f]{8,}(-[0-9a-f]{4,})*/gi, "#").replace(/\d+/g, "#");
  return `${where}|${e.name || "Error"}|${msg}|${pagePattern(path)}`.slice(0, 200);
}

export function alertText(a: { where: string; name?: string; message?: string; digest?: string; path: string; method?: string; seen: number; when: Date }) {
  const what = `${a.name || "Error"}: ${firstLine(a.message) || "(no message)"}`;
  const time = a.when.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const subject = `⚠️ Quicklee error: ${pagePattern(a.path)}`.slice(0, 120);
  const text = [
    `Something broke on quicklee.pro.`,
    ``,
    `Page: ${a.method ? `${a.method} ` : ""}${pagePattern(a.path)}`,
    `Where: ${a.where === "browser" ? "in a visitor's browser" : "on the server"}`,
    `Error: ${what}`,
    a.digest ? `Code: ${a.digest} (search this in Vercel → Logs)` : "",
    `When: ${time} India time`,
    a.seen > 1 ? `Seen ${a.seen} times since the last alert.` : "",
    ``,
    `You get at most one email per kind of error every 6 hours. Details: Vercel → your project → Logs.`,
  ].filter((l) => l !== "").join("\n");
  return { subject, text };
}
