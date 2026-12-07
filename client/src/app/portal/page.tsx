import { cookies } from "next/headers";
import { Suspense } from "react";
import { PortalMessage } from "@/components/portal/ClientJoin";
import { DevicePortal } from "@/components/portal/DevicePortal";
import { Notch } from "@/components/portal/Notch";
import { dbConfigured } from "@/db/client";
import { siteLocked } from "@/lib/site";
import { clientView, DEVICE_COOKIE } from "@/server/client-access";
import ClientOverview from "../client/ClientOverview";

export const metadata = {
  title: "Your project · Quicklee",
  description: "Your project's progress, files and payments.",
  robots: { index: false, follow: false },
};

/** The client portal for a browser the studio allowed in through a shared link. */
export default async function Page() {
  if (siteLocked) return null;
  const secret = (await cookies()).get(DEVICE_COOKIE)?.value;
  const view = dbConfigured && secret ? await clientView(secret) : null;
  if (!view) {
    return (
      <PortalMessage title="You're signed out of the portal" sub="This device's access ended, or it was never allowed in. Open the portal link your studio shared to ask again." />
    );
  }
  return (
    <DevicePortal view={view}>
      <Suspense><Notch /><ClientOverview /></Suspense>
    </DevicePortal>
  );
}
