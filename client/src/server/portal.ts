import "server-only";
import type { User } from "@supabase/supabase-js";
import { dbConfigured } from "@/db/client";
import { serverAuth } from "@/lib/auth-server";
import { sessionFromUser } from "@/lib/identity";
import { loadWorkspace, type WorkspaceData } from "./data";

/**
 * The signed-in workspace's projects, clients and team for a portal page, or null when the
 * database isn't connected yet (the portal then keeps data in the browser) or the user is a
 * client-portal login. Uses the locally verified JWT so it can run alongside
 * requirePortalSession instead of after it.
 */
export async function portalData(): Promise<WorkspaceData | null> {
  if (!dbConfigured) return null;
  const auth = await serverAuth();
  const { data } = (await auth?.auth.getClaims()) ?? { data: null };
  const c = data?.claims;
  if (!c?.sub || c.is_anonymous) return null; // requirePortalSession redirects to sign-in
  const session = sessionFromUser({ id: c.sub, email: c.email, user_metadata: c.user_metadata ?? {}, app_metadata: c.app_metadata ?? {} } as User);
  if (session.kind === "client") return null;
  return loadWorkspace(c.sub, { name: session.name, email: session.email, studio: session.workspace });
}
