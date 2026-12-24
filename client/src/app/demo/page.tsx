import { Suspense } from "react";
import { Notch } from "@/components/portal/Notch";
import { DemoPortal } from "@/components/portal/DemoPortal";
import { siteLocked } from "@/lib/site";
import { Season } from "@/components/season/SeasonScene";
import Home from "../Home";

export const metadata = {
  title: "Demo workspace · Quicklee",
  description: "The workspace with sample data, for design reference.",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (siteLocked) return null;
  return <DemoPortal side="workspace"><Suspense><Season><Notch /><Home /></Season></Suspense></DemoPortal>;
}
