// What the site's own pages send with every JSON POST to /api/* (Lee, the document writer,
// rephrase). Shared by the browser code and the server check (src/server/request-guard.ts).
//
// A custom header is a CSRF barrier on top of SameSite cookies and the Origin check: another site
// can't add it without a CORS preflight, and these routes never answer preflights with permission.
// A plain HTML form or <img> can't send it at all.

export const REQUESTED_BY_HEADER = "X-Quicklee-Requested-By";
export const REQUESTED_BY_VALUE = "web";

/** Largest JSON body the API routes read (Lee's snapshot and a full document draft fit well under). */
export const API_MAX_BYTES = 512 * 1024;

export const apiJsonHeaders: Record<string, string> = {
  "Content-Type": "application/json",
  [REQUESTED_BY_HEADER]: REQUESTED_BY_VALUE,
};
