import { redirect } from "next/navigation";
import { Toaster } from "@/components/ui/sonner";
import { PortalMessage } from "@/components/portal/ClientJoin";
import { GiftUnwrap } from "@/components/portal/GiftUnwrap";
import { dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
import { googleWorkspaceSetupPath, needsGoogleWorkspaceSetup } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import { giftInfo } from "@/server/gifts";

export const metadata = {
  title: "You've got a gift · Quicklee",
  description: "A Quicklee plan, free. Unwrap it to start.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** A gift link. Opening it changes nothing; unwrapping needs an account and a tap. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  if (siteLocked) return null;
  const { token } = await params;
  const user = await verifiedUser();
  const client = !!user?.app_metadata?.["quicklee_client_id"];
  // A Google account that hasn't set up its workspace yet does that first, then comes back here.
  if (user && !client && needsGoogleWorkspaceSetup(user)) redirect(googleWorkspaceSetupPath(`/gift/${token}`));
  const info = dbConfigured ? await giftInfo(token, user && !client ? user.id : null).catch(() => null) : null;
  if (!info) return <PortalMessage title="This gift link isn't valid" sub="Check that you opened the whole link, or ask whoever sent it for a new one." />;
  if (info.state !== "open" && !info.claimed) {
    return <PortalMessage
      title={info.state === "used" ? "This gift has all been unwrapped" : info.state === "expired" ? "This gift has expired" : "This gift was turned off"}
      sub={`Ask ${info.from || "whoever sent it"} for a new link.`} />;
  }
  return <>
    <GiftUnwrap token={token}
      gift={{ plan: info.plan, days: info.days, for: info.for, from: info.from, message: info.message, expires: info.expires }}
      viewer={!user ? { kind: "out" } : client ? { kind: "client" } : { kind: "owner", seed: user.id, claimed: info.claimed }} />
    <Toaster closeButton />
  </>;
}
