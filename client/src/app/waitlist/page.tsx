import { dbConfigured } from "@/db/client";
import Waitlist from "@/components/waitlist/Waitlist";
import { waitlistTotal } from "@/server/waitlist";

export const metadata = {
  title: "Join the waitlist · Quicklee",
  description: "Run every client and get paid in full. Quicklee is the calm workspace for freelancers and agencies in India. Join the waitlist for early access.",
  openGraph: {
    title: "Quicklee: run every client, get paid in full",
    description: "Leads, projects, a client portal, documents and payments in one calm workspace. Join the waitlist for early access.",
  },
};

// The live count changes as people join; a minute of caching is plenty.
export const revalidate = 60;

async function total() {
  if (!dbConfigured) return null;
  try { return await waitlistTotal(); } catch { return null; } // before the migration runs, just hide the count
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ref = (await searchParams)["ref"];
  const refCode = typeof ref === "string" && /^[a-f0-9]{8}$/.test(ref) ? ref : null;
  return <Waitlist total={await total()} refCode={refCode} />;
}
