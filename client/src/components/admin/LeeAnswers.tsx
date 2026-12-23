"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { forgetLeeFeedback, loadLeeFeedback, type LeeFeedback } from "@/app/actions/founder";
import { LeeText } from "@/components/portal/LeeText";
import { SectionHead } from "@/components/portal/Widgets";
import { LeeThumb } from "@/components/portal/LeeThumb";

const Up = () => <span className="inline-flex align-[-2px]"><LeeThumb size={15} /></span>;
const Down = () => <span className="inline-flex align-[-2px]"><LeeThumb down size={15} /></span>;
import { Empty } from "./data";
import { Card, Kpi, useToast } from "./Kit";

// Lee's 👍/👎 (drizzle/0031_lee_feedback.sql): how each model does over 30 days, and the answers
// people marked not helpful, with the question, so the instructions in src/server/lee.ts can be fixed.

const pct = (up: number, down: number) => (up + down ? `${Math.round((up / (up + down)) * 100)}%` : "—");
const when = (at: string) => new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function LeeAnswersPage() {
  const [data, setData] = useState<LeeFeedback | null | undefined>(undefined);
  const [toast, say] = useToast();
  useEffect(() => { void loadLeeFeedback().then(setData); }, []);

  if (data === undefined) return <div><SectionHead eyebrow="Lee" title="Lee's answers" /><p className="type-subhead text-muted-foreground">Loading…</p></div>;
  if (data === null) return <div><SectionHead eyebrow="Lee" title="Lee's answers" /><Empty title="Feedback can't be read yet">Apply migration 0031 (bun run db:migrate), then reload.</Empty></div>;

  const up = data.models.reduce((s, m) => s + m.up, 0), down = data.models.reduce((s, m) => s + m.down, 0);
  const forget = async (id: number) => {
    if (!(await forgetLeeFeedback(id))) return say("Couldn't delete that. Try again.");
    setData((d) => d && { ...d, down: d.down.filter((x) => x.id !== id) });
    say("Deleted");
  };
  return (
    <div>
      <SectionHead eyebrow="Lee" title="Lee's answers" sub={<>What people said about Lee&apos;s answers. <Up /> keeps only the rating; <Down /> keeps the question and answer so you can see what went wrong.</>} />
      <div className="gap-g grid grid-cols-[minmax(0,1fr)] sm:grid-cols-3">
        <Kpi i={0} label="Helpful, last 30 days" value={pct(up, down)} note={`${up + down} ratings`} />
        <Kpi i={1} label={<span className="inline-flex items-center gap-1.5"><Up />Helpful</span>} value={String(up)} note="last 30 days" />
        <Kpi i={2} label={<span className="inline-flex items-center gap-1.5"><Down />Not helpful</span>} value={String(down)} note="last 30 days" />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card i={1} title="By model" sub="Last 30 days">
          {data.models.length ? (
            <table className="type-subhead w-full">
              <thead><tr className="text-left text-muted-foreground"><th className="pb-2 font-medium">Model</th><th className="pb-2 text-right font-medium" aria-label="Helpful"><Up /></th><th className="pb-2 text-right font-medium" aria-label="Not helpful"><Down /></th><th className="pb-2 text-right font-medium">Helpful</th></tr></thead>
              <tbody>
                {data.models.map((m) => (
                  <tr key={m.model} className="border-t border-[var(--hairline)]">
                    <td className="max-w-[16ch] truncate py-2.5 pr-2">{m.model}</td>
                    <td className="py-2.5 text-right tabular-nums">{m.up}</td>
                    <td className="py-2.5 text-right tabular-nums">{m.down}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums">{pct(m.up, m.down)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="type-subhead text-muted-foreground">No ratings yet.</p>}
        </Card>

        <Card i={2} title="Not helpful" sub={data.down.length ? `Latest ${data.down.length}, newest first` : undefined}>
          {data.down.length ? (
            <ul className="flex flex-col">
              {data.down.map((f) => (
                <li key={f.id} className="border-b border-[var(--hairline)] py-4 first:pt-0 last:border-0 last:pb-0">
                  <div className="type-footnote flex flex-wrap items-center gap-x-2 text-muted-foreground">
                    <span className="font-medium text-foreground">{f.studio}</span>
                    {f.person && <span>· {f.person}</span>}
                    <span>· {when(f.at)}</span>
                    <span className="capsule px-2 py-0.5 text-[11px]">{f.model} · {f.mode}</span>
                    {f.tag && <span className="capsule px-2 py-0.5 text-[11px]">{f.tag}</span>}
                    <button type="button" onClick={() => void forget(f.id)} className="lee-control ml-auto" title="Delete" aria-label="Delete this feedback"><Trash2 size={14} /></button>
                  </div>
                  <p className="type-callout mt-2 font-medium">“{f.question}”</p>
                  <div className="mt-2 rounded-[18px] bg-foreground/[0.04] p-3.5"><LeeText text={f.answer} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="type-subhead text-muted-foreground">No answers marked not helpful. Nice.</p>}
        </Card>
      </div>
      {toast}
    </div>
  );
}
