"use client";

import { useRouter } from "next/navigation";
import { updateTicket } from "@/app/actions/founder";
import { SectionHead } from "@/components/portal/Widgets";
import type { FeatureStage, Ticket } from "@/data/admin";
import { Empty, useFounder } from "./data";
import { Card, useToast } from "./Kit";

const steps: { id: FeatureStage; label: string }[] = [
  { id: "review", label: "In review" }, { id: "planned", label: "Planned" }, { id: "building", label: "Building" }, { id: "shipped", label: "Shipped" },
];

export function RequestsPage() {
  const { tickets } = useFounder();
  const router = useRouter();
  const [toast, say] = useToast();
  const ideas = tickets.filter((t) => t.topic === "Feature idea");
  const move = async (t: Ticket, stage: FeatureStage) => {
    if (await updateTicket({ workspace: t.workspace, audience: t.audience, id: t.id, stage })) router.refresh();
    else say("That wasn't saved. Try again.");
  };
  return (
    <div>
      <SectionHead eyebrow="Requests" title="Feature requests" sub="Ideas sent from Settings → Support. Answer them in Queries." />
      {!ideas.length ? <Empty title="No ideas yet">A request with the topic &quot;Feature idea&quot; shows up here.</Empty> : (
        <ol className="gap-g grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2">
          {ideas.map((t, i) => {
            const at = steps.findIndex((s) => s.id === t.stage);
            return (
              <li key={`${t.audience}:${t.id}`}>
                <Card i={i} inner="p-pad-sm" className="h-full">
                  <p className="type-footnote text-muted-foreground">{t.studio} · {new Date(t.created).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                  <p className="type-callout mt-1 flex-1 whitespace-pre-wrap">{t.text}</p>
                  <div role="radiogroup" aria-label="Where this idea stands" className="mt-4 grid grid-cols-4 gap-1">
                    {steps.map((s, k) => (
                      <button key={s.id} type="button" role="radio" aria-checked={k === at} onClick={() => void move(t, s.id)}
                        className={`type-footnote flex flex-col gap-1.5 rounded-[10px] px-1 py-1.5 text-left transition-colors hover:bg-pane ${k === at ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                        <span className={`h-1 rounded-full ${k <= at ? "bg-ink" : "bg-foreground/10"}`} />
                        <span className="truncate px-0.5">{s.label}</span>
                      </button>
                    ))}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      {toast}
    </div>
  );
}
