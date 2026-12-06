import { Suspense } from "react";
import { Gate } from "@/components/portal/Gate";
import { requireFounderSession } from "@/lib/auth-server";
import type { PortalSearch } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import Admin from "./Admin";

export const metadata = {
  title: "Founder console · Quicklee",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const session = await requireFounderSession(await searchParams);
  return <Gate key={session.accountId} session={session}><Suspense><Admin /></Suspense></Gate>;
}
