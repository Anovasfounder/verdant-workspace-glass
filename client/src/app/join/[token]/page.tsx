import { Toaster } from "@/components/ui/sonner";
import { PortalMessage } from "@/components/portal/ClientJoin";
import { TeamJoin } from "@/components/portal/TeamJoin";
import { dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
import { siteLocked } from "@/lib/site";
import { inviteInfo } from "@/server/team-invites";

export const metadata = {
  title: "Join your team · Quicklee",
  description: "Accept your invite to a Quicklee workspace.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** A teammate's invite link. Opening it changes nothing; joining needs a tap after signing in. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  if (siteLocked) return null;
  const { token } = await params;
  const [info, user] = await Promise.all([dbConfigured ? inviteInfo(token) : null, verifiedUser()]);
  if (!info) return <PortalMessage title="This invite link isn't valid" sub="Check that you opened the whole link, or ask for a new one." />;
  if (info.state === "used") return <PortalMessage title="This invite has been used" sub="If that was you, sign in to open the workspace. Otherwise ask for a new link." />;
  if (info.state !== "open") return <PortalMessage title={info.state === "expired" ? "This invite has expired" : "This invite was turned off"} sub={`Ask ${info.inviter || info.studio || "the studio"} for a new link.`} />;

  return <>
    <TeamJoin
      token={token}
      invite={{ studio: info.studio, name: info.name, email: info.email, role: info.role, inviter: info.inviter }}
      signedIn={user ? { email: user.email ?? "", client: !!user.app_metadata?.["quicklee_client_id"] } : null}
      google={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"}
    />
    <Toaster closeButton />
  </>;
}
