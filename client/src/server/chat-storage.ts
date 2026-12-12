import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  MAX_BYTES,
  mediaType,
  mediaMimes,
  type Attachment,
} from "@/lib/attachments";
import type { ChatAccess } from "./chat-access";

export const pendingFile = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .regex(/^[^\\/\p{Cc}\u202a-\u202e\u2066-\u2069]+$/u),
  size: z.int().min(1).max(MAX_BYTES),
});
export type StoredFile = Attachment & { path: string };
const bucketName = "quicklee-chat";
const key = () =>
  process.env["SUPABASE_SECRET_KEY"] ||
  process.env["SUPABASE_SERVICE_ROLE_KEY"];
export function storageConfigured() {
  return !!key() && !!process.env["NEXT_PUBLIC_SUPABASE_URL"];
}
let checkedUntil = 0;
export async function storage() {
  const admin = createClient(process.env["NEXT_PUBLIC_SUPABASE_URL"]!, key()!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).storage;
  if (Date.now() > checkedUntil) {
    let { data } = await admin.getBucket(bucketName);
    if (!data) {
      await admin.createBucket(bucketName, {
        public: false,
        fileSizeLimit: MAX_BYTES,
        allowedMimeTypes: [...mediaMimes, "application/octet-stream"],
      });
      data = (await admin.getBucket(bucketName)).data;
    }
    if (!data || data.public || Number(data.file_size_limit) !== MAX_BYTES)
      throw Error("Private bucket configuration required");
    checkedUntil = Date.now() + 60000;
  }
  return admin.from(bucketName);
}

// The caller cannot attach an object belonging to another uploader, thread or message.
export async function uploadPath(
  access: ChatAccess,
  id: string,
  file: z.infer<typeof pendingFile>,
) {
  const { topic } = await access.query<{ topic: string }>({ op: "prepare" });
  return createHmac("sha256", key()!)
    .update(JSON.stringify([topic, access.identity, id, file.name, file.size]))
    .digest("hex");
}
export async function verifyUpload(
  access: ChatAccess,
  id: string,
  file: z.infer<typeof pendingFile>,
): Promise<StoredFile> {
  const path = await uploadPath(access, id, file);
  const bucket = await storage();
  const { data } = await bucket.createSignedUrl(path, 60);
  if (!data) throw Error("Upload missing");
  const response = await fetch(data.signedUrl, {
    headers: { Range: "bytes=0-31" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const range = response.headers
    .get("content-range")
    ?.match(/^bytes 0-(\d+)\/(\d+)$/);
  const valid =
    response.status === 206
      ? range &&
        Number(range[2]) === file.size &&
        Number(range[1]) === Math.min(31, file.size - 1)
      : response.status === 200 &&
        Number(response.headers.get("content-length")) === file.size;
  if (!valid || !response.body) {
    await response.body?.cancel();
    throw Error("Invalid upload");
  }
  const reader = response.body.getReader();
  const bytes = new Uint8Array(Math.min(32, file.size));
  try {
    let offset = 0;
    while (offset < bytes.length) {
      const { value, done } = await reader.read();
      if (done) throw Error("Incomplete upload");
      const chunk = value.subarray(0, bytes.length - offset);
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
  } finally {
    await reader.cancel();
  }
  const type = mediaType(
    bytes,
    response.headers.get("content-type")?.split(";")[0] ?? "",
  );
  return { ...file, path, type };
}
