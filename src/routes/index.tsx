import { createFileRoute } from "@tanstack/react-router";
import { Mascot, MobileBar, Sidebar, TopPill } from "@/components/portal/Shell";
import { ActionStack, GoalCard, Notifications, Projects, StatGrid } from "@/components/portal/HomeSections";
import { actions, freelancer, goal, notices, projects, stats } from "@/data/home";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Home · Freelancer Portal" },
      { name: "description", content: "Your clients, money collected, dues and next actions in one calm view." },
      { property: "og:title", content: "Home · Freelancer Portal" },
      { property: "og:description", content: "Your clients, money collected, dues and next actions in one calm view." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <MobileBar />
      <Mascot />
      <main className="mx-auto max-w-[1440px] px-5 pb-40 pt-6 md:pl-[128px] md:pr-8 md:pt-8">
        <div className="flex flex-col-reverse gap-5 md:flex-row md:items-start md:justify-between">
          <GoalCard name={freelancer.name} collected={goal.collected} target={goal.target} unpaid={goal.invoicedUnpaid} />
          <div className="flex justify-end"><TopPill unread={notices.length} /></div>
        </div>
        <div className="mt-8 flex flex-col gap-10">
          <StatGrid stats={stats} />
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <ActionStack items={actions} />
            <Notifications items={notices} />
          </div>
          <Projects items={projects} />
        </div>
      </main>
    </div>
  );
}
