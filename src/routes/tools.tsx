import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ToolsPage } from "@/components/portal/Tools";
import { notices } from "@/data/home";

export const Route = createFileRoute("/tools")({
  head: () => ({
    meta: [
      { title: "Tools · Freelancer Portal" },
      { name: "description", content: "Generate proposals, contracts, invoices and more, then send them to your client in one go." },
      { property: "og:title", content: "Tools · Freelancer Portal" },
      { property: "og:description", content: "Generate proposals, contracts, invoices and more, then send them to your client in one go." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Tools,
});

function Tools() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Sidebar active="tools" />
      <MobileBar active="tools" />
      <QuickDock storageKey="freelancer-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <ToolsPage top={<TopPill unread={notices.length} />} />
      </main>
    </div>
  );
}
