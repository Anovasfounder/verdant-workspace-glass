import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { MoneyPage } from "@/components/portal/Money";
import { notices } from "@/data/home";

export const Route = createFileRoute("/money")({
  head: () => ({
    meta: [
      { title: "Money · Freelancer Portal" },
      { name: "description", content: "Your payment methods, revenue, client payment requests, available funds and withdrawals." },
      { property: "og:title", content: "Money · Freelancer Portal" },
      { property: "og:description", content: "Your payment methods, revenue, client payment requests, available funds and withdrawals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Money,
});

function Money() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Sidebar active="money" />
      <MobileBar active="money" />
      <QuickDock storageKey="freelancer-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <MoneyPage top={<TopPill unread={notices.length} />} />
      </main>
    </div>
  );
}
