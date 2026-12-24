// Goals: monthly targets against what really happened, and where the leads come from.
import { removeWithUndo } from "../UndoToast";
import { AnimatePresence } from "framer-motion";
import { useState } from "react";
import { CalendarDays, IndianRupee, Send, StickyNote, Target, UserPlus } from "lucide-react";
import { dayKey, monthActual, sourceStats, type MonthActual, type MonthGoal, type SourceStat } from "@/data/marketing";
import { useWorkspaceData } from "@/data/workspace";
import { usePipeline } from "@/lib/pipeline-store";
import { Label, Modal, fieldCls, inr } from "../Forms";
import { haptic } from "../Sheet";
import { NewButton, NumberField, PageFooter, Surface, Table, Toolbar, type Column } from "./kit";
import { putBack, upsert, useBoard } from "./store";

type Row = MonthGoal & { actual: MonthActual };

const monthName = (id: string) => new Date(`${id}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** "17 of 15" with a thin bar; green once the target is reached. */
function Progress({ done, goal, format = String }: { done: number; goal: number; format?: (n: number) => string }) {
  if (!goal) return <span className="text-muted-foreground">{format(done)}</span>;
  const pct = Math.round((done / goal) * 100);
  return (
    <span className="block min-w-[140px]">
      <span className="flex items-baseline justify-between gap-3 tabular-nums"><span>{format(done)} <span className="text-muted-foreground">of {format(goal)}</span></span><span className={`type-footnote ${pct >= 100 ? "font-semibold text-primary" : "text-muted-foreground"}`}>{pct}%</span></span>
      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-foreground/[0.08]"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-primary" : "bg-foreground/35"}`} style={{ width: `${Math.min(100, pct)}%` }} /></span>
    </span>
  );
}

const columns: Column<Row>[] = [
  { key: "month", label: "Month", icon: <CalendarDays />, value: (r) => r.id, render: (r) => monthName(r.id) },
  { key: "revenue", label: "Money received", icon: <IndianRupee />, value: (r) => r.actual.revenue, render: (r) => <Progress done={r.actual.revenue} goal={r.revenue} format={inr} /> },
  { key: "leads", label: "New leads", icon: <UserPlus />, value: (r) => r.actual.leads, render: (r) => <Progress done={r.actual.leads} goal={r.leads} /> },
  { key: "posts", label: "Published", icon: <Send />, value: (r) => r.actual.posts, render: (r) => <Progress done={r.actual.posts} goal={r.posts} /> },
  { key: "note", label: "Focus", icon: <StickyNote />, render: (r) => r.note, className: "min-w-[180px]" },
];

const sourceColumns: Column<SourceStat & { id: string }>[] = [
  { key: "source", label: "Source", icon: <Target />, value: (s) => s.source, render: (s) => s.source },
  { key: "leads", label: "Leads", align: "right", value: (s) => s.leads, render: (s) => s.leads },
  { key: "won", label: "Won", align: "right", value: (s) => s.won, render: (s) => s.won },
  { key: "rate", label: "Win rate", align: "right", value: (s) => s.won / s.leads, render: (s) => `${Math.round((s.won / s.leads) * 100)}%` },
  { key: "value", label: "Deal value", align: "right", value: (s) => s.value, render: (s) => inr(s.value) },
];

export function GoalsTab({ onToast }: { onToast: (m: string) => void }) {
  const { board, update, demo, now } = useBoard();
  const data = useWorkspaceData();
  const pipeline = usePipeline();
  const leads = demo ? data.leads : pipeline.leads;
  const [open, setOpen] = useState<MonthGoal | null>(null);
  const goals = board.goals ?? [];
  const actual = (month: string) => (demo && data.marketing.actuals[month]) || monthActual(month, leads, demo ? [] : pipeline.payments, board.posts);
  const rows: Row[] = [...goals].sort((a, b) => b.id.localeCompare(a.id)).map((g) => ({ ...g, actual: actual(g.id) }));
  const thisMonth = dayKey(now).slice(0, 7);
  const blank = (): MonthGoal => ({ id: thisMonth, revenue: 0, leads: 0, posts: 0, note: "" });
  const openNew = () => setOpen(goals.find((g) => g.id === thisMonth) ?? blank());
  const save = (g: MonthGoal) => { update((b) => ({ goals: upsert(b.goals ?? [], g) })); setOpen(null); haptic(14); onToast(`Goal saved for ${monthName(g.id)}`); };
  const remove = (id: string) => {
    const g = (board.goals ?? []).find((x) => x.id === id), at = (board.goals ?? []).findIndex((x) => x.id === id);
    if (!g) return;
    void removeWithUndo({ title: `Delete the goal for ${monthName(id)}?`, confirm: "Delete goal", done: "Goal deleted",
      remove: () => { update((b) => ({ goals: (b.goals ?? []).filter((x) => x.id !== id) })); setOpen(null); },
      undo: () => update((b) => ({ goals: putBack(b.goals ?? [], g, at) })) });
  };
  const sources = sourceStats(leads).map((s) => ({ ...s, id: s.source }));
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Surface>
        <Toolbar><h2 className="type-headline px-1">Monthly goals</h2><NewButton onClick={openNew}>Set a goal</NewButton></Toolbar>
        <Table columns={columns} rows={rows} onOpen={(r) => setOpen(goals.find((g) => g.id === r.id) ?? null)} onAdd={openNew} addLabel="Set a goal" empty="Set this month's targets. Money, leads and published posts fill in by themselves." />
      </Surface>
      <Surface>
        <Toolbar><h2 className="type-headline px-1">Where leads come from</h2></Toolbar>
        <Table columns={sourceColumns} rows={sources} empty="Add leads and you'll see which sources bring the most work." />
      </Surface>
      <AnimatePresence>{open && <GoalPage key={open.id} goal={open} saved={goals} onClose={() => setOpen(null)} onSave={save} onDelete={remove} />}</AnimatePresence>
    </div>
  );
}

function GoalPage({ goal, saved, onClose, onSave, onDelete }: { goal: MonthGoal; saved: MonthGoal[]; onClose: () => void; onSave: (g: MonthGoal) => void; onDelete: (id: string) => void }) {
  const [g, setG] = useState(goal);
  const existing = saved.some((x) => x.id === goal.id);
  const set = <K extends keyof MonthGoal>(k: K, v: MonthGoal[K]) => setG((x) => ({ ...x, [k]: v }));
  // Picking a month that already has a goal opens that goal, so nothing gets overwritten blind.
  const pickMonth = (id: string) => { if (/^\d{4}-\d{2}$/.test(id)) setG(saved.find((x) => x.id === id) ?? { ...g, id }); };
  const valid = g.revenue > 0 || g.leads > 0 || g.posts > 0;
  return (
    <Modal size="md" label="Monthly goal" title="Monthly goal" icon={<Target />} onClose={onClose}
      footer={<PageFooter onDelete={existing ? () => onDelete(goal.id) : undefined} onCancel={onClose} onSave={() => valid && onSave(g)} disabled={!valid} />}>
      <div className="space-y-5">
        <Label label="Month"><input type="month" value={g.id} disabled={existing} onChange={(e) => pickMonth(e.target.value)} className={fieldCls} /></Label>
        <Label label="Money to receive (₹)"><NumberField value={g.revenue} onChange={(v) => set("revenue", v)} placeholder="150000" /></Label>
        <Label label="New leads"><NumberField value={g.leads} onChange={(v) => set("leads", v)} placeholder="20" /></Label>
        <Label label="Posts to publish"><NumberField value={g.posts} onChange={(v) => set("posts", v)} placeholder="8" /></Label>
        <Label label="Focus" hint="Optional"><input value={g.note} maxLength={500} onChange={(e) => set("note", e.target.value)} placeholder="The one thing to push this month" className={fieldCls} /></Label>
      </div>
    </Modal>
  );
}
