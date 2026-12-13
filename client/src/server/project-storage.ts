import "server-only";
import { createHmac } from "node:crypto";
import { AwsClient } from "aws4fetch";

// Project files live in a private Cloudflare R2 bucket. Browsers upload and download straight
// to R2 with short-lived signed links; the app server only signs them and checks the result.
// Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (see BACKEND.md).

const env = (k: string) => process.env[k]?.trim() || "";
export const filesConfigured = () =>
  !!(env("R2_ACCOUNT_ID") && env("R2_ACCESS_KEY_ID") && env("R2_SECRET_ACCESS_KEY") && env("R2_BUCKET"));

let client: AwsClient | null = null;
const r2 = () =>
  (client ??= new AwsClient({ accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY"), service: "s3", region: "auto" }));
const objectUrl = (key: string) =>
  `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${encodeURIComponent(env("R2_BUCKET"))}/${key.split("/").map(encodeURIComponent).join("/")}`;

/**
 * The object key for an upload, derived from who uploads what to which project, so the browser
 * can't point a finished upload at somebody else's object.
 */
export function objectKey(parts: (string | number)[]) {
  return "pf/" + createHmac("sha256", env("R2_SECRET_ACCESS_KEY")).update(JSON.stringify(parts)).digest("hex");
}

async function signed(key: string, method: "PUT" | "GET" | "HEAD" | "DELETE", seconds: number, query: Record<string, string> = {}) {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(seconds));
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  const req = await r2().sign(new Request(url, { method }), { aws: { signQuery: true } });
  return req.url;
}

/** A link the browser PUTs the file to, valid for 15 minutes. */
export const uploadUrl = (key: string) => signed(key, "PUT", 900);

/** A link to the file for 5 minutes: downloaded under its own name, or shown inline (images only). */
export function downloadUrl(key: string, name: string, inline = false) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const disposition = `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  return signed(key, "GET", 300, { "response-content-disposition": disposition, ...(inline ? {} : { "response-content-type": "application/octet-stream" }) });
}

/** The stored object's size and type, or null when nothing was uploaded under the key. */
export async function objectInfo(key: string): Promise<{ size: number; mime: string } | null> {
  const res = await r2().fetch(objectUrl(key), { method: "HEAD", signal: AbortSignal.timeout(15000) });
  if (res.status === 404) return null;
  if (!res.ok) throw Error(`R2 HEAD ${res.status}`);
  return { size: Number(res.headers.get("content-length")), mime: res.headers.get("content-type")?.split(";")[0]?.trim() ?? "" };
}

/** Deletes objects. One that fails stays in the bucket, but no database row points at it any more. */
export async function removeObjects(keys: string[]) {
  await Promise.all(keys.map((k) => r2().fetch(objectUrl(k), { method: "DELETE", signal: AbortSignal.timeout(15000) }).catch(() => null)));
}
