"use client";

import { memo } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { ActionStack, Hero, SecLabel, StatGrid } from "@/components/portal/HomeSections";
import { useSheet } from "@/components/portal/Sheet";
import type { ActionItem, Stat } from "@/data/home";
import { ago, inrFull, inrShort, replyDue, sum, type Event } from "@/data/admin";
import { useSession, firstName } from "@/lib/session";
import { AdminTopPill } from "./AdminShell";
import { Columns } from "./Charts";
import { useFounder } from "./data";
import { Card } from "./Kit";

const eventLook: Record<Event["kind"], { icon: GlossName; text: (studio: string) => string }> = {
  signup: { icon: "users", text: (s) => `New sign-up: ${s}` },
  payment: { icon: "wallet", text: (s) => `${s} recorded a payment` },
  ticket: { icon: "chat", text: (s) => `${s} sent a request` },
};

export const PulseBody = memo(function PulseBody() {
  const s = useSession();
  const { open } = useSheet();
  const { overview, tickets } = useFounder();
  const { workspaces, weeks, recent, waitlist } = overview;
  const waiting = tickets.filter((t) => t.status === "open").map((t) => ({ t, due: replyDue(t).left })).sort((a, b) => a.due - b.due);
  const active = workspaces.filter((w) => w.activeDays > 0).length;
  const week = weeks.at(-1)!;
  const labels = weeks.map((w, i) => (i === weeks.length - 1 ? "This wk" : new Date(w.start).toLocaleDateString("en-IN", { day: "numeric", month: "short" })));
  const stats: Stat[] = [
    { id: "clients", label: "Workspaces", value: workspaces.length, note: `${week.signups} new this week`, tint: "mint", trend: weeks.map((w) => w.signups) },
    { id: "progress", label: "Active, 30 days", value: active, note: overview.measuredSince ? "opened Quicklee" : "counting starts now", tint: "lime" },
    { id: "collected", label: "Client money, 30 days", value: sum(workspaces.map((w) => w.gmv)), prefix: "₹", note: "recorded as received", tint: "peach", trend: weeks.map((w) => w.value) },
    { id: "outstanding", label: "Waiting on you", value: waiting.length, note: `${waiting.filter((w) => w.due < 0).length} past the reply target`, tint: "rose" },
  ];
  const needs: ActionItem[] = waiting.slice(0, 6).map(({ t, due }) => ({
    id: `${t.audience}:${t.id}`, kind: "Query", icon: "chat", cta: "Reply", title: t.text.slice(0, 80),
    meta: `${t.studio} · ${due < 0 ? "reply target missed" : `${due >= 60 ? `${Math.floor(due / 60)}h` : `${due}m`} left to reply`}`,
  }));
  return (
    <>
      <div className="sticky-top frame-top xl:h-0 xl:items-start"><AdminTopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={firstName(s?.name ?? "Founder")} eyebrow="Quicklee · Founder console">
          <span className="font-semibold text-foreground">{workspaces.length} workspace{workspaces.length === 1 ? "" : "s"}</span> on Quicklee.{" "}
          {waiting.length ? <><span className="font-semibold text-foreground">{waiting.length} request{waiting.length === 1 ? "" : "s"}</span> waiting for a reply.</> : "Nobody is waiting for a reply."}
        </Hero>
      </div>

      <div className="gap-s mt-[var(--section)] flex flex-col">
        <StatGrid stats={stats} />

        <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 lg:gap-g">
          <div className="flex min-w-0 lg:col-span-7"><ActionStack key={needs.map((n) => n.id).join()} items={needs} title="Needs you today" keep onDo={() => open("queries")} /></div>
          <section className="flex min-w-0 flex-col gap-g lg:col-span-5">
            <SecLabel no="02" title="Latest" />
            <Card i={1} className="flex-1">
              {recent.length ? (
                <ul className="flex flex-col">
                  {recent.slice(0, 6).map((e, i) => (
                    <li key={i} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                      <GlossIcon name={eventLook[e.kind].icon} className="!h-9 !w-9" />
                      <span className="type-subhead min-w-0 flex-1 truncate">{eventLook[e.kind].text(e.studio)}</span>
                      {e.amount !== null && <span className="type-subhead shrink-0 font-semibold [font-feature-settings:'tnum']">{inrShort(e.amount)}</span>}
                      <span suppressHydrationWarning className="type-footnote shrink-0 text-right text-muted-foreground">{ago(e.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="type-subhead grid min-h-[160px] place-items-center text-muted-foreground">Nothing has happened yet.</p>}
            </Card>
          </section>
        </div>

        <section className="flex flex-col gap-g">
          <SecLabel no="03" title="Trend" action="Growth" onAction={() => open("growth")} />
          <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
            <Card i={3} className="lg:col-span-7" title="Client money recorded per week" sub={`${week.paid} payment${week.paid === 1 ? "" : "s"} this week · last 12 weeks`}>
              <Columns data={weeks.map((w) => w.value)} labels={labels} format={inrFull} axisFormat={(n) => inrShort(n, 1)} label="Payments freelancers recorded from their clients per week" sub={(i) => `${weeks[i]!.paid} payments`} />
            </Card>
            <Card i={4} className="lg:col-span-5" title="Waitlist" sub={`${waitlist.week} joined in the last 7 days`}>
              <p className="t-num font-semibold tracking-[-0.03em]">{waitlist.total.toLocaleString("en-IN")}</p>
              <p className="type-subhead mt-1 text-muted-foreground">people waiting</p>
            </Card>
          </div>
        </section>
      </div>
    </>
  );
});
