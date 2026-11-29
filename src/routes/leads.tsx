import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { LeadsPage } from "@/components/portal/Leads";
import { notices } from "@/data/home";

const desc = "Track every lead by source, quality and stage — from first hello to won deal.";
export const Route = createFileRoute("/leads")({
  head: () => ({
    meta: [
      { title: "Leads · Freelancer Portal" },
      { name: "description", content: desc },
      { property: "og:title", content: "Leads · Freelancer Portal" },
      { property: "og:description", content: desc },
    ],
  }),
  component: Leads,
});

function Leads() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Sidebar active="sales" />
      <MobileBar active="sales" />
      <QuickDock storageKey="freelancer-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <LeadsPage top={<TopPill unread={notices.length} />} />
      </main>
    </div>
  );
}
