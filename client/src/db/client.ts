import "server-only";
import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/** The app's connection: the app_user role through Neon's pooled host. Never the owner role. */
const url = process.env["DATABASE_URL"];

/** False until Neon is connected (DATABASE_URL set). The portal then keeps data in the browser. */
export const dbConfigured = !!url;

let instance: NeonHttpDatabase<typeof schema> | null = null;
export function db() {
  if (!url) throw new Error("DATABASE_URL is not set");
  instance ??= drizzle({ client: neon(url), schema });
  return instance;
}
export type Db = NeonHttpDatabase<typeof schema>;

type Results<T extends readonly BatchItem<"pg">[]> = { [K in keyof T]: T[K] extends BatchItem<"pg"> ? Awaited<T[K]> : never };

/**
 * Runs `build(db)`'s queries as one transaction in a single HTTP round trip, acting for
 * `userId` (a Supabase user id that the caller has already verified). The first statement
 * scopes the transaction to that user, so the RLS policies in drizzle/0001_security.sql
 * limit every query to their workspace and role. Returns the queries' results in order.
 */
export async function asUser<const T extends readonly [BatchItem<"pg">, ...BatchItem<"pg">[]]>(userId: string, build: (d: Db) => T): Promise<Results<T>> {
  const d = db();
  const scope = d.execute(sql`select set_config('app.user_id', ${userId}, true)`);
  const [, ...rest] = await d.batch([scope, ...build(d)] as unknown as readonly [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  return rest as unknown as Results<T>;
}
