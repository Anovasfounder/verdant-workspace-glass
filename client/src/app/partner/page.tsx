import { PortalMessage } from "@/components/portal/ClientJoin";
import { PartnerPortal } from "@/components/partner/PartnerPortal";
import { dbConfigured } from "@/db/client";
import { siteLocked } from "@/lib/site";
import { partnerSecret, partnerState, partnerView } from "@/server/affiliates";

export const metadata = {
  title: "Partner · Quicklee",
  description: "Your Quicklee referral link, earnings and payouts.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The affiliate's one-page portal. Only a browser a founder allowed (cookie) gets in. */
export default async function Page() {
  if (siteLocked) return null;
  const secret = dbConfigured ? await partnerSecret() : null;
  // partnerState also keeps an allowed browser in for another 90 days.
  const state = secret ? await partnerState(secret).catch(() => null) : null;
  const view = secret && state?.status === "approved" ? await partnerView(secret).catch(() => null) : null;
  if (!view) return <PortalMessage title="Open your sign-in link" sub="This browser isn't signed in to a partner page. Open the link the Quicklee team sent you, or ask them for a new one." />;
  return <PartnerPortal initial={view} />;
}
