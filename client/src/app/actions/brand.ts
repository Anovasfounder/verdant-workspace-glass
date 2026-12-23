"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireDbActor } from "@/server/auth";
import { planLimitError } from "@/server/plan-access";

/** The workspace's branding: the name and logo clients see in their portal. */
export interface Brand { name: string; studio: string; logo: string | null; canEdit: boolean }

export async function brandAction(): Promise<Brand | null> {
  if (!dbConfigured) return null;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.my_brand() as brand`)] as const);
    return ((r.rows[0] as { brand: Brand | null } | undefined)?.brand) ?? null;
  } catch {
    return null;
  }
}

// The browser shrinks the logo to 256px before sending, so a real one is far below this.
const brandInput = z.strictObject({
  name: z.string().trim().max(80),
  logo: z.string().max(400_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable(),
});

export async function saveBrandAction(input: unknown): Promise<ActionResult<Brand>> {
  if (!dbConfigured) return fail("offline", "Branding needs the database to be connected.");
  const parsed = brandInput.safeParse(input);
  if (!parsed.success) return fail("invalid", "Use a PNG, JPG or WebP logo and a name up to 80 characters.");
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.set_brand(${parsed.data.name}, ${parsed.data.logo}) as brand`)] as const);
    const brand = (r.rows[0] as { brand: Brand | null } | undefined)?.brand;
    return brand ? ok(brand) : fail("failed", "Couldn't save your branding.");
  } catch (e) {
    const over = planLimitError(e);
    if (over) return over;
    const code = (e as { code?: string; cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code;
    if (code === "42501") return fail("forbidden", "Only the owner or an admin can change the branding.");
    return fail("failed", "Couldn't save your branding. Try again.");
  }
}
