import { portalDestination } from "@/lib/document-links";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ClientJoin, PortalMessage } from "@/components/portal/ClientJoin";
import { dbConfigured } from "@/db/client";
import { siteLocked } from "@/lib/site";
import { DEVICE_COOKIE, deviceState, linkInfo, linkLogo } from "@/server/client-access";

export const metadata = {
  title: "Your project portal · Quicklee",
  description: "Open the project portal your studio shared with you.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ doc?: string | string[] }> }) {
  const destination = portalDestination((await searchParams).doc);
  if (siteLocked) return null;
  const { token } = await params;
  const link = dbConfigured ? await linkInfo(token) : null;
  if (!link) {
    return <PortalMessage title="This link isn't active" sub="It may have been reset or switched off. Ask your studio for a new portal link." />;
  }
  // A browser that already asked through this studio's link: go in, or keep waiting.
  const secret = (await cookies()).get(DEVICE_COOKIE)?.value;
  const state = secret ? await deviceState(secret) : null;
  const same = state && state.company === link.company && state.studio === link.studio;
  if (same && state.status === "approved") redirect(destination);
  return <ClientJoin destination={destination} token={token} company={link.company} studio={link.studio} logo={await linkLogo(token)} pending={same && state.status === "pending" ? state.code : null} />;
}
