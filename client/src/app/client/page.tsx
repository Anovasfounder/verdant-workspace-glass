import { Suspense } from "react";
import { Notch } from "@/components/portal/Notch";
import { Gate } from "@/components/portal/Gate";
import { requirePortalSession } from "@/lib/auth-server";
import type { PortalSearch } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import ClientOverview from "./ClientOverview";

export const metadata = {
  title: "Overview · Quicklee",
  description: "See your project progress, documents to review and payments due, all in one place.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const session = await requirePortalSession("/client", await searchParams);
  return <Gate key={session.accountId} session={session}><Suspense><Notch /><ClientOverview /></Suspense></Gate>;
}
