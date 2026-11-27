import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ClientsPage } from "@/components/portal/Clients";
import { notices } from "@/data/home";

export const Route = createFileRoute("/clients")({
  head: () => ({
    meta: [
      { title: "Clients · Freelancer Portal" },
      { name: "description", content: "Every client in one place: profile, projects, money, chats and latest updates." },
      { property: "og:title", content: "Clients · Freelancer Portal" },
      { property: "og:description", content: "Every client in one place: profile, projects, money, chats and latest updates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Clients,
});

function Clients() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Sidebar active="clients" />
      <MobileBar active="clients" />
      <QuickDock storageKey="freelancer-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <ClientsPage top={<TopPill unread={notices.length} />} />
      </main>
    </div>
  );
}
