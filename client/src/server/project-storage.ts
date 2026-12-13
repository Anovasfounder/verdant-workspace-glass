import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { MAX_FILE_BYTES } from "@/lib/project-files";

// Project files live in a private Supabase Storage bucket (the same project as sign-in and chat
// uploads). Browsers upload and download straight to Supabase with short-lived signed links; the
// app server only signs them and checks the result. Env: SUPABASE_SECRET_KEY (see BACKEND.md).

const BUCKET = "quicklee-projects";
const secret = () => process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
export const filesConfigured = () => !!secret() && !!process.env["NEXT_PUBLIC_SUPABASE_URL"];

let checkedUntil = 0;
/** The bucket, created private on first use; refuses to work if someone made it public. */
async function bucket() {
  const admin = createClient(process.env["NEXT_PUBLIC_SUPABASE_URL"]!, secret(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).storage;
  if (Date.now() > checkedUntil) {
    let { data } = await admin.getBucket(BUCKET);
    if (!data) {
      await admin.createBucket(BUCKET, { public: false, fileSizeLimit: MAX_FILE_BYTES });
      data = (await admin.getBucket(BUCKET)).data;
    }
    if (!data || data.public) throw Error("Private bucket configuration required");
    checkedUntil = Date.now() + 60_000;
  }
  return admin.from(BUCKET);
}

/**
 * The object key for an upload, derived from who uploads what to which project, so the browser
 * can't point a finished upload at somebody else's object.
 */
export function objectKey(parts: (string | number)[]) {
  return "pf/" + createHmac("sha256", secret()).update(JSON.stringify(parts)).digest("hex");
}

/** A link the browser PUTs the file to (Supabase keeps it valid for 2 hours). */
export async function uploadUrl(key: string) {
  const { data, error } = await (await bucket()).createSignedUploadUrl(key, { upsert: false });
  if (error || !data) throw Error("Couldn't sign the upload");
  return data.signedUrl;
}

/** A link to the file for 5 minutes: downloaded under its own name, or shown inline (images only). */
export async function downloadUrl(key: string, name: string, inline = false) {
  const { data, error } = await (await bucket()).createSignedUrl(key, 300, inline ? {} : { download: name });
  if (error || !data) throw Error("Couldn't sign the download");
  return data.signedUrl;
}

/** The stored object's size and type, or null when nothing was uploaded under the key. */
export async function objectInfo(key: string): Promise<{ size: number; mime: string } | null> {
  const { data } = await (await bucket()).info(key);
  if (!data) return null;
  return { size: Number(data.size), mime: data.contentType?.split(";")[0]?.trim() ?? "" };
}

/** Deletes objects. One that fails stays in the bucket, but no database row points at it any more. */
export async function removeObjects(keys: string[]) {
  if (keys.length) await (await bucket()).remove(keys).catch(() => null);
}
