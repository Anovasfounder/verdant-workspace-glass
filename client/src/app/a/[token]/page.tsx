import { redirect } from "next/navigation";
import { PortalMessage } from "@/components/portal/ClientJoin";
import { PartnerJoin } from "@/components/partner/PartnerJoin";
import { dbConfigured } from "@/db/client";
import { siteLocked } from "@/lib/site";
import { partnerLinkInfo, partnerSecret, partnerState } from "@/server/affiliates";

export const metadata = {
  title: "Your partner page · Quicklee",
  description: "Sign in to your Quicklee partner page.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** An affiliate's sign-in link, made in Admin → Affiliates. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  if (siteLocked) return null;
  const { token } = await params;
  const link = dbConfigured ? await partnerLinkInfo(token).catch(() => null) : null;
  if (!link) return <PortalMessage title="This link isn't active" sub="It may have been reset. Ask the Quicklee team for a new sign-in link." />;
  // A browser that already asked: go in, or keep waiting.
  const secret = await partnerSecret();
  const state = secret ? await partnerState(secret).catch(() => null) : null;
  const same = state?.name === link.name;
  if (same && state.status === "approved") redirect("/partner");
  return <PartnerJoin token={token} name={link.name} pending={same && state.status === "pending" ? state.code : null} />;
}
