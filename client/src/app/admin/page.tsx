import { Suspense } from "react";
import { Gate } from "@/components/portal/Gate";
import { adminDestination, type PortalSearch, type Session } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import { founderBilling, founderData, founderSystem, founderUser, isFounder } from "@/server/founder";
import { readSeason } from "@/server/season";
import Admin from "./Admin";
import AdminLogin from "./AdminLogin";

export const metadata = {
  title: "Founder console · Quicklee",
  robots: { index: false, follow: false },
};

// Only accounts in app.founders get in; everyone else sees the admin sign-in. This session is separate
// from the workspace's: being signed in at /login neither opens the console nor is changed by it.
export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const s = await founderUser();
  const founder = !!s && (await isFounder(s.user.id));
  // Founders always need 2FA here: the code, or setting it up first (src/lib/two-factor.ts).
  if (!s || !founder || s.step !== "done") {
    const { sheet, notice } = await searchParams;
    return <AdminLogin next={typeof sheet === "string" ? adminDestination(`/admin?sheet=${sheet}`) : "/admin"}
      notice={typeof notice === "string" ? notice : ""} google={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"}
      step={s && founder && s.step !== "done" ? s.step : undefined} />;
  }
  const user = s.user;
  const [data, billing, system, season] = await Promise.all([founderData(user.id), founderBilling(user.id), founderSystem(user.id), readSeason(true)]);
  const name = String(user.user_metadata?.["full_name"] ?? user.user_metadata?.["name"] ?? "Founder");
  const session: Session = { accountId: "founder-console", kind: "freelancer", name, email: user.email ?? "", workspace: "Quicklee", userId: null, actingAs: null };
  return <Gate session={session}><Suspense><Admin {...data} billing={billing} system={system} season={season} /></Suspense></Gate>;
}
