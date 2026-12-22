import { Suspense } from "react";
import { Notch } from "@/components/portal/Notch";
import { Gate } from "@/components/portal/Gate";
import { PlanEnded } from "@/components/portal/PlanEnded";
import { requirePortalSession } from "@/lib/auth-server";
import { withMembership, type PortalSearch } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import { portalData } from "@/server/portal";
import ClientOverview from "./ClientOverview";

export const metadata = {
  title: "Overview · Quicklee",
  description: "See your project progress, documents to review and payments due, all in one place.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const search = await searchParams;
  // Sign-in check and the workspace data load in parallel: one Supabase check, one database round trip.
  const [signedIn, data] = await Promise.all([requirePortalSession("/client", search), portalData()]);
  const session = withMembership(signedIn, data?.me);
  if (data?.plan?.ended) return <PlanEnded plan={data.plan} seed={data.workspaceId} />;
  return <Gate key={session.accountId} session={session} data={data}><Suspense><Notch /><ClientOverview /></Suspense></Gate>;
}
