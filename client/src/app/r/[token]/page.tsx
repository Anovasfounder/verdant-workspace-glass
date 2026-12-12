import { PortalMessage } from "@/components/portal/ClientJoin";
import { ReviewForm } from "@/components/marketing/ReviewForm";
import { dbConfigured } from "@/db/client";
import { siteLocked } from "@/lib/site";
import { TOKEN_RE } from "@/server/client-access";
import { reviewAskInfo } from "@/server/marketing";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Write a review · Quicklee",
  description: "A studio you worked with asked for a short review.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** A client's review link (Marketing → Reviews → Ask). Their review shows up in the studio's Reviews. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  if (siteLocked) return null;
  const { token } = await params;
  const info = dbConfigured && TOKEN_RE.test(token) ? await reviewAskInfo(token).catch(() => null) : null;
  if (!info) return <PortalMessage title="This review link isn't active" sub="It may have expired. Ask the studio for a new one." />;
  return <ReviewForm token={token} info={info} />;
}
