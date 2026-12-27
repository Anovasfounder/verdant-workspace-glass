import "server-only";
import { sql } from "drizzle-orm";
import type { User } from "@supabase/supabase-js";
import { asUser, dbConfigured } from "@/db/client";
import { serverAuth } from "@/lib/auth-server";
import { sessionFromUser } from "@/lib/identity";
import { loadWorkspace, type WorkspaceData } from "./data";
import { isFounder } from "./founder";
import { readSeason } from "./season";
import { planStatus } from "./plan-access";
import { after } from "next/server";
import { sendWelcome } from "./brand-mail";
import { waitingForCode } from "@/lib/two-factor";
import { attachReferral } from "./affiliates";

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
  if (!c?.sub || c.is_anonymous || waitingForCode(c)) return null; // requirePortalSession redirects to sign-in
  const session = sessionFromUser({ id: c.sub, email: c.email, user_metadata: c.user_metadata ?? {}, app_metadata: c.app_metadata ?? {} } as User);
  if (session.kind === "client") return null;
  const [workspace, founder, plan, season] = await Promise.all([loadWorkspace(c.sub, { name: session.name, email: session.email, studio: session.workspace }), isFounder(c.sub), planStatus(c.sub), readSeason()]);
  // Out of time: the page shows how to renew, and none of the work is sent to the browser.
  if (plan?.ended) return { ...workspace, records: [], projects: [], clients: [], members: [], founder, plan };
  // Counts this as an active day for the founder console. Never worth failing the page over.
  await asUser(c.sub, (d) => [d.execute(sql`select app.touch_activity()`)]).catch(() => {});
  // The welcome email after the first sign-in (owners of a new workspace, once; app.welcome_mail).
  if (workspace.me?.owner) after(() => sendWelcome(c.sub));
  // Came through an affiliate's /go/<code> link: tie the workspace to them (once, before any payment).
  if (workspace.me?.owner) await attachReferral(c.sub);
  return { ...workspace, founder, plan, season };
}
