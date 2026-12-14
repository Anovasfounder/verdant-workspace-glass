"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { Empty } from "./data";

export function SystemPage() {
  return (
    <div>
      <SectionHead eyebrow="System" title="System" sub="Uptime, latency, limits and releases" />
      <Empty title="Not connected yet">No monitoring service reports here, so nothing is shown. Deployments and errors are in your Vercel dashboard.</Empty>
    </div>
  );
}
