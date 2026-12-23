import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Gate } from "@/components/portal/Gate";
import type { Session } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import { founderBilling, founderData, founderSystem, founderUser, isFounder } from "@/server/founder";
import { readSeason } from "@/server/season";
import Admin from "./Admin";

export const metadata = {
  title: "Founder console · Quicklee",
  robots: { index: false, follow: false },
};

// Only accounts in app.founders get in; everyone else sees "not found".
export default async function Page() {
  if (siteLocked) return null;
  const user = await founderUser();
  if (!user) redirect("/login?next=%2Fadmin");
  if (!(await isFounder(user.id))) notFound();
  const [data, billing, system, season] = await Promise.all([founderData(user.id), founderBilling(user.id), founderSystem(user.id), readSeason(true)]);
  const name = String(user.user_metadata?.["full_name"] ?? user.user_metadata?.["name"] ?? "Founder");
  const session: Session = { accountId: "founder-console", kind: "freelancer", name, email: user.email ?? "", workspace: "Quicklee", userId: null, actingAs: null };
  return <Gate session={session}><Suspense><Admin {...data} billing={billing} system={system} season={season} /></Suspense></Gate>;
}
