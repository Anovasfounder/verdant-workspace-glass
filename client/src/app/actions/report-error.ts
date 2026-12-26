"use server";

// A page crashed in a visitor's browser (src/app/error.tsx, global-error.tsx): tell the founders.
// Only the error's name, first line, digest and the path go up; 5 reports per 10 minutes per network.
import { z } from "zod";
import { clientIp } from "@/server/request-guard";
import { limitAll } from "@/server/rate-limit-shared";
import { reportError } from "@/server/error-alerts";

const shape = z.object({ name: z.string().max(100).optional(), message: z.string().max(300).optional(), digest: z.string().max(100).optional(), path: z.string().min(1).max(300) });

export async function reportCrashAction(input: unknown): Promise<void> {
  const p = shape.safeParse(input);
  if (!p.success) return;
  const ip = await clientIp();
  const v = await limitAll([{ key: `crash:${ip}`, rule: { limit: 5, windowMs: 10 * 60_000 } }]);
  if (!v.ok) return;
  const { name, message, digest, path } = p.data;
  await reportError({ where: "browser", path, ...(name ? { name } : {}), ...(message ? { message } : {}), ...(digest ? { digest } : {}) });
}
