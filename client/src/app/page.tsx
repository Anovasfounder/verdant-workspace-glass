import { Suspense } from "react";
import { Notch } from "@/components/portal/Notch";
import { Gate } from "@/components/portal/Gate";
import { PlanEnded } from "@/components/portal/PlanEnded";
import { requirePortalSession } from "@/lib/auth-server";
import { withMembership, type PortalSearch } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import { portalData } from "@/server/portal";
import { Season } from "@/components/season/SeasonScene";
import Home from "./Home";

export const metadata = {
  title: "Home · Quicklee",
  description: "Your clients, money collected, dues and next actions in one calm view.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const search = await searchParams;
  // Sign-in check and the workspace data load in parallel: one Supabase check, one database round trip.
  const [signedIn, data] = await Promise.all([requirePortalSession("/", search), portalData()]);
  const session = withMembership(signedIn, data?.me);
  if (data?.plan?.ended) return <PlanEnded plan={data.plan} seed={data.workspaceId} />;
  return <Gate key={session.accountId} session={session} data={data}><Suspense><Season setting={data?.season}><Notch /><Home /></Season></Suspense></Gate>;
}
