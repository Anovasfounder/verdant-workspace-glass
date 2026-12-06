import { Suspense } from "react";
import { Notch } from "@/components/portal/Notch";
import { DemoPortal } from "@/components/portal/DemoPortal";
import { siteLocked } from "@/lib/site";
import ClientOverview from "../../client/ClientOverview";

export const metadata = {
  title: "Demo client portal · Quicklee",
  description: "The client portal with sample data, for design reference.",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (siteLocked) return null;
  return <DemoPortal side="client"><Suspense><Notch /><ClientOverview /></Suspense></DemoPortal>;
}
