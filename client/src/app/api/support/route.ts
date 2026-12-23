import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireDbActor, requireFounder } from "@/server/auth";
import { limitAll } from "@/server/rate-limit-shared";
import {
  choices,
  fileError,
  maxAttachment,
  supportTopics,
} from "@/data/support";
import type { Ticket } from "@/data/settings";

const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  if (
    request.headers.get("x-quicklee-support") !== "1" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Open Support in Quicklee.", 403);
  const length = Number(request.headers.get("content-length"));
  if (!length || length > maxAttachment + 65536)
    return fail("Choose one file up to 3 MB.", 413);
  const actor = await requireDbActor({ evenIfEnded: true }).catch(() => null);
  if (!actor) return fail("Sign in again to send this request.", 401);
  const { userId } = actor;
  const limit = await limitAll([
    { key: "support:" + userId, rule: { limit: 12, windowMs: 3600000 } },
  ]);
  if (!limit.ok)
    return fail("Too many requests. Try again later or email us.", 429);
  const form = await request.formData().catch(() => null);
  if (!form) return fail("Check the request and try again.");
  const parsed = z
    .object({
      topic: z.enum(supportTopics),
      issue: z.string(),
      text: z.string().trim().min(1).max(600),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !parsed.success ||
    !choices(parsed.data.topic).includes(parsed.data.issue)
  )
    return fail("Select an issue and add a brief note.");
  const ticket: Ticket = {
    ...parsed.data,
    id: "T-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16),
    at: new Date().toISOString(),
    status: "open",
  };
  const file = form.get("file");
  let data: string | null = null;
  if (file !== null) {
    if (typeof file === "string" || form.getAll("file").length !== 1)
      return fail("Choose one file.");
    const error = fileError(file);
    if (error) return fail(error);
    const bytes = Buffer.from(await file.arrayBuffer());
    const type =
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "png"
        : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
          ? "jpg"
          : bytes.toString("ascii", 0, 4) === "RIFF" &&
              bytes.toString("ascii", 8, 12) === "WEBP"
            ? "webp"
            : bytes.toString("ascii", 0, 5) === "%PDF-"
              ? "pdf"
              : null;
    if (!type)
      return fail("The file doesn't look like a supported image or PDF.");
    const stem = file.name
      .replace(/\.[^.]*$/, "")
      .replace(/[^a-zA-Z0-9 _-]/g, "_")
      .trim()
      .slice(0, 90);
    ticket.attachment = {
      id: crypto.randomUUID(),
      name: (stem || "attachment") + "." + type,
      size: file.size,
    };
    data = bytes.toString("base64");
  }
  try {
    await asUser(userId, (d) => [
      d.execute(
        sql`select app.create_support(${JSON.stringify(ticket)}::jsonb,${data})`,
      ),
    ]);
    return Response.json({ ticket }, { status: 201 });
  } catch {
    return fail("We couldn't save your request. Try again or email us.", 503);
  }
}

export async function GET(request: Request) {
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("file"));
  if (!id.success) return fail("Attachment unavailable.", 404);
  // The same link is used in Settings → Support and in the founder console, which have separate
  // sign-ins. The database decides whether either of them may read this file.
  const read = async (userId: string) => {
    const [result] = await asUser(userId, (d) => [
      d.execute<{ filename: string; data: string }>(
        sql`select * from app.support_file(${id.data}::uuid)`,
      ),
    ]);
    return result.rows[0];
  };
  const member = await requireDbActor({ evenIfEnded: true }).catch(() => null);
  let file = member ? await read(member.userId) : undefined;
  if (!file) {
    const founder = await requireFounder().catch(() => null);
    if (!member && !founder) return fail("Sign in to download this file.", 401);
    if (founder) file = await read(founder.userId);
  }
  if (!file) return fail("Attachment unavailable.", 404);
  return new Response(new Uint8Array(Buffer.from(file.data, "base64")), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(file.filename)}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
