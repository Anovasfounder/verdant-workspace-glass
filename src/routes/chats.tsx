import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ChatsPage } from "@/components/portal/Chats";
import { notices } from "@/data/home";

const desc = "Every client conversation, with revisions, updates and payments sorted for you.";
export const Route = createFileRoute("/chats")({
  head: () => ({
    meta: [
      { title: "Chats · Freelancer Portal" },
      { name: "description", content: desc },
      { property: "og:title", content: "Chats · Freelancer Portal" },
      { property: "og:description", content: desc },
    ],
  }),
  component: Chats,
});

function Chats() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Sidebar active="chats" />
      <MobileBar active="chats" />
      <QuickDock storageKey="freelancer-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-24 md:pt-8">
        <ChatsPage top={<TopPill unread={notices.length} />} />
      </main>
    </div>
  );
}
