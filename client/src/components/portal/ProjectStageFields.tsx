import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { AnimatePresence, Reorder, motion, useDragControls } from "framer-motion";
import { ArrowRight, Check, ChevronDown, GripVertical, Plus, Trash2, X } from "lucide-react";
import type { Task } from "@/data/clientProjects";
import {
  MAX_STAGE_NAME,
  MAX_STAGES,
  stageDetailsFor,
  stageNameError,
  stageNames,
  stagePlace,
  stageProgress,
  stageStatusLabel,
  stageStatusOrder,
  type StageDraft,
  type StageRow,
} from "@/data/project-stages";
import { MAX_STAGE_TASKS, type ProjectFull } from "@/data/projects";
import { newId } from "@/lib/data-actions";
import { cn } from "@/lib/utils";
import { Chips, GhostBtn, Label, Panel, fieldCls } from "./Forms";

/*
 * Stages are the project's own: named, ordered, added and removed by the studio, and shown
 * to the client in this order. The editor works on a draft (StageDraft) that the Edit
 * project modal saves in one go, so nothing changes until Save.
 */

const rowProgress = (r: StageRow) => stageProgress(r);
const statusTone: Record<StageRow["status"], string> = {
  planning: "bg-foreground/[0.06] text-muted-foreground",
  active: "bg-[oklch(0.93_0.06_150)] text-[oklch(0.36_0.1_150)] dark:bg-[oklch(0.78_0.16_150/0.16)] dark:text-[oklch(0.84_0.15_150)]",
  review: "bg-[oklch(0.93_0.05_255)] text-[oklch(0.4_0.12_255)] dark:bg-[oklch(0.7_0.12_255/0.18)] dark:text-[oklch(0.84_0.1_255)]",
  "on-hold": "bg-[oklch(0.94_0.06_75)] text-[oklch(0.42_0.1_60)] dark:bg-[oklch(0.8_0.14_75/0.16)] dark:text-[oklch(0.86_0.12_75)]",
  completed: "bg-success text-primary-foreground",
};

function StatusTag({ r }: { r: StageRow }) {
  const v = rowProgress(r);
  return (
    <span className={cn("type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium tabular-nums", statusTone[r.status])}>
      {stageStatusLabel[r.status]}{r.status !== "completed" && v > 0 ? ` · ${v}%` : ""}
    </span>
  );
}

/** The stage's place in the list: a tick when done, its number otherwise (ink when current). */
function StageMark({ n, done, current }: { n: number; done: boolean; current: boolean }) {
  return (
    <span aria-hidden className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums",
      done ? "bg-success text-primary-foreground" : current ? "bg-ink text-ink-foreground" : "bg-foreground/[0.06] text-muted-foreground")}>
      {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : n}
    </span>
  );
}

export function ProjectStageFields({ draft, onChange, disabled }: {
  draft: StageDraft;
  onChange: (draft: StageDraft) => void;
  disabled: boolean;
}) {
  const { rows, current } = draft;
  const [open, setOpen] = useState<string | null>(current);
  const [adding, setAdding] = useState("");
  const [addTried, setAddTried] = useState(false);

  const setRows = (next: StageRow[], cur = current) => onChange({ rows: next, current: cur });
  const edit = (key: string, patch: Partial<StageRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setRows(next);
  };
  /** Makes a stage current; a stage that hadn't started moves to "In progress". */
  const makeCurrent = (key: string) =>
    setRows(rows.map((r) => (r.key === key && r.status === "planning" ? { ...r, status: "active" } : r)), key);
  const remove = (key: string) => {
    const i = rows.findIndex((r) => r.key === key);
    const next = rows.filter((r) => r.key !== key);
    // Removing the current stage hands "current" to the stage after it (or before, at the end).
    const cur = key === current ? (next[i] ?? next[i - 1])?.key ?? "" : current;
    setRows(next, cur);
    if (open === key) setOpen(null);
  };

  const addRow = { key: "__new", name: adding };
  const addError = adding.trim() ? stageNameError(rows, addRow) : addTried ? "Type a name for the new stage" : null;
  const add = () => {
    setAddTried(true);
    if (stageNameError(rows, addRow) || rows.length >= MAX_STAGES) return;
    const row: StageRow = { key: newId("stage"), name: adding.trim(), status: "planning", progress: 0, tasks: [] };
    setRows([...rows, row], rows.length ? current : row.key);
    setAdding("");
    setAddTried(false);
  };

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <p className="type-subhead text-muted-foreground">
        Your client sees these stages, in this order, on their portal. Drag <GripVertical className="inline h-3.5 w-3.5 align-[-2px]" /> to reorder, click a name to rename it, and open a stage to set its status and tasks. Nothing changes until you press Save.
      </p>

      <Reorder.Group axis="y" values={rows} onReorder={(next: StageRow[]) => setRows(next)} className="space-y-2">
        {rows.map((r, i) => (
          <StageItem key={r.key} r={r} i={i} rows={rows} isCurrent={r.key === current} open={open === r.key}
            onToggle={() => setOpen(open === r.key ? null : r.key)} onEdit={(patch) => edit(r.key, patch)} onMove={(by) => move(i, by)}
            onMakeCurrent={() => makeCurrent(r.key)} onRemove={() => remove(r.key)}
            onAdvance={rows[i + 1] ? () => { makeCurrent(rows[i + 1]!.key); setOpen(rows[i + 1]!.key); } : undefined} nextName={rows[i + 1]?.name} />
        ))}
      </Reorder.Group>

      <div>
        <div className="flex gap-2">
          <input value={adding} maxLength={MAX_STAGE_NAME} onChange={(e) => setAdding(e.target.value)} placeholder={rows.length >= MAX_STAGES ? `Up to ${MAX_STAGES} stages` : "Add a stage, e.g. Content"}
            disabled={rows.length >= MAX_STAGES} aria-label="New stage name" aria-invalid={!!addError}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} className={fieldCls} />
          <GhostBtn onClick={add} disabled={rows.length >= MAX_STAGES}><Plus className="h-4 w-4" />Add stage</GhostBtn>
        </div>
        {addError && <p className="type-footnote mt-1.5 text-destructive">{addError}</p>}
      </div>
    </fieldset>
  );
}

function StageItem({ r, i, rows, isCurrent, open, onToggle, onEdit, onMove, onMakeCurrent, onRemove, onAdvance, nextName }: {
  r: StageRow; i: number; rows: StageRow[]; isCurrent: boolean; open: boolean;
  onToggle: () => void; onEdit: (patch: Partial<StageRow>) => void; onMove: (by: number) => void;
  onMakeCurrent: () => void; onRemove: () => void; onAdvance: (() => void) | undefined; nextName: string | undefined;
}) {
  const controls = useDragControls();
  const [confirm, setConfirm] = useState(false);
  const error = stageNameError(rows, r);
  const done = r.status === "completed";
  const hasWork = r.tasks.length > 0 || r.progress > 0;
  const label = r.name.trim() || `Stage ${i + 1}`;
  const onGripKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowUp") { e.preventDefault(); onMove(-1); }
    if (e.key === "ArrowDown") { e.preventDefault(); onMove(1); }
  };

  return (
    <Reorder.Item value={r} dragListener={false} dragControls={controls}
      className={cn("relative rounded-[14px] border bg-surface dark:bg-foreground/[0.04]",
        isCurrent ? "border-ink shadow-[0_0_0_1px_var(--ink)] dark:border-foreground/40 dark:shadow-none" : "border-foreground/12")}>
      <div className="flex items-center gap-2 py-2 pl-1.5 pr-2">
        <button type="button" onPointerDown={(e) => controls.start(e)} onKeyDown={onGripKey} aria-label={`Move ${label}. Use the up and down arrow keys.`}
          className="grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-[8px] text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground active:cursor-grabbing">
          <GripVertical className="h-4 w-4" />
        </button>
        <StageMark n={i + 1} done={done} current={isCurrent} />
        <div className="min-w-0 flex-1">
          <input value={r.name} maxLength={MAX_STAGE_NAME} onChange={(e) => onEdit({ name: e.target.value })} aria-label={`Stage ${i + 1} name`} aria-invalid={!!error}
            placeholder="Stage name"
            className={cn("type-callout h-10 w-full rounded-[8px] border bg-transparent px-2 font-medium outline-none transition-colors",
              error ? "border-destructive" : "border-transparent hover:border-foreground/15 focus:border-ink focus:bg-surface")} />
        </div>
        {isCurrent && <span className="type-footnote hidden shrink-0 rounded-full bg-ink px-2.5 py-1 font-medium text-ink-foreground sm:inline">Current</span>}
        <span className="hidden sm:inline-flex"><StatusTag r={r} /></span>
        {confirm ? (
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={onRemove} className="type-footnote h-8 rounded-full bg-destructive px-3 font-medium text-white">Delete{r.tasks.length ? ` + ${r.tasks.length} task${r.tasks.length === 1 ? "" : "s"}` : ""}</button>
            <button type="button" onClick={() => setConfirm(false)} aria-label="Keep stage" className="grid h-8 w-8 place-items-center rounded-full hover:bg-foreground/[0.06]"><X className="h-4 w-4" /></button>
          </span>
        ) : (
          <button type="button" onClick={() => (hasWork ? setConfirm(true) : onRemove())} disabled={rows.length <= 1}
            aria-label={`Delete ${label}`} title={rows.length <= 1 ? "A project needs at least one stage" : `Delete ${label}`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-destructive disabled:opacity-40">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={onToggle} aria-expanded={open} aria-label={open ? `Close ${label}` : `Edit ${label} status and tasks`}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-foreground/[0.06]">
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} />
        </button>
      </div>
      {error && <p className="type-footnote -mt-1 px-[76px] pb-2 text-destructive">{error}</p>}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}
            className="space-y-4 border-t border-[var(--hairline)] p-4">
            <div className="flex flex-wrap items-center gap-2 sm:hidden"><StatusTag r={r} />{isCurrent && <span className="type-footnote rounded-full bg-ink px-2.5 py-1 font-medium text-ink-foreground">Current</span>}</div>
            {!isCurrent && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-foreground/[0.035] px-3 py-2.5">
                <span className="type-footnote text-muted-foreground">The current stage is the one highlighted for your client.</span>
                <GhostBtn onClick={onMakeCurrent}>Make current stage</GhostBtn>
              </div>
            )}
            {isCurrent && done && onAdvance && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[oklch(0.95_0.05_150)] px-3 py-2.5 dark:bg-[oklch(0.78_0.16_150/0.12)]">
                <span className="type-subhead font-medium">{label} is done. Start the next stage?</span>
                <GhostBtn onClick={onAdvance}>Move on to {nextName?.trim() || "next stage"}<ArrowRight className="h-4 w-4" /></GhostBtn>
              </div>
            )}
            <Label group label="Status">
              <Chips items={stageStatusOrder.map((s) => ({ id: s, label: stageStatusLabel[s] }))} value={r.status} onChange={(status) => onEdit({ status })} />
            </Label>
            <StageProgress r={r} onEdit={onEdit} />
            <StageTasks r={r} onEdit={onEdit} />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

function StageProgress({ r, onEdit }: { r: StageRow; onEdit: (patch: Partial<StageRow>) => void }) {
  const v = rowProgress(r);
  const auto = r.status === "completed" ? "Done stages count as 100%." : r.tasks.length ? "Worked out from the tasks below." : null;
  return (
    <Label label="Progress" hint={auto ?? "Drag to set, or add tasks to work it out"}>
      <span className="flex items-center gap-4">
        {auto ? (
          <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="bg-progress block h-full rounded-full" style={{ width: `${v}%` }} /></span>
        ) : (
          <input type="range" min={0} max={100} step={5} value={r.progress} onChange={(e) => onEdit({ progress: +e.target.value })} aria-label="Stage progress"
            className="form-range flex-1" style={{ "--pct": `${v}%` } as CSSProperties} />
        )}
        <span className="display-num w-14 shrink-0 text-right text-[20px]">{v}%</span>
      </span>
    </Label>
  );
}

function StageTasks({ r, onEdit }: { r: StageRow; onEdit: (patch: Partial<StageRow>) => void }) {
  const tasks = r.tasks;
  const setTasks = (next: Task[]) => onEdit({ tasks: next });
  const editTask = (id: string, patch: Partial<Task>) => setTasks(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  return (
    <Panel title="Tasks" right={<span className="type-footnote text-muted-foreground">{tasks.filter((t) => t.done).length}/{tasks.length} done · shared with the client</span>}>
      {!tasks.length && <p className="type-footnote mb-2 text-muted-foreground">No tasks yet. Tasks show your client what this stage covers, and work out its progress for you.</p>}
      <ul className="space-y-2">
        {tasks.map((task, k) => (
          <li key={task.id} className="flex items-center gap-2">
            <input type="checkbox" checked={task.done} aria-label={`Mark task ${k + 1} done`} onChange={(e) => editTask(task.id, { done: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-primary" />
            <input value={task.name} maxLength={300} aria-label={`Task ${k + 1}`} placeholder="Task name" aria-invalid={!task.name.trim()}
              autoFocus={!task.name} onChange={(e) => editTask(task.id, { name: e.target.value })} className={`${fieldCls} min-w-0 flex-1`} />
            <input type="number" inputMode="numeric" min={0} max={100} value={task.done ? 100 : (task.progress ?? "")} placeholder="%" disabled={task.done}
              aria-label={`Task ${k + 1} progress percent`}
              onChange={(e) => editTask(task.id, { progress: Math.round(Math.min(100, Math.max(0, Number(e.target.value)))) })}
              className={cn(fieldCls, "w-16 shrink-0 px-2 text-center")} />
            <button type="button" aria-label={`Remove task ${k + 1}`} onClick={() => setTasks(tasks.filter((t) => t.id !== task.id))}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" disabled={tasks.length >= MAX_STAGE_TASKS} onClick={() => setTasks([...tasks, { id: newId("task"), name: "", done: false }])}
        className="type-subhead mt-3 flex h-10 items-center gap-1.5 font-medium disabled:opacity-50">
        <Plus className="h-4 w-4" />Add task
      </button>
    </Panel>
  );
}

/** Read-only view of the stages for the project overview: each stage with its status and progress. */
export function StageTrack({ project, onManage }: { project: ProjectFull; onManage?: (() => void) | undefined }) {
  const names = stageNames(project);
  const { index, count } = stagePlace(project);
  return (
    <Panel title="Stages" right={<span className="flex items-center gap-3"><span className="type-footnote text-muted-foreground">Stage {index + 1} of {count}</span>{onManage && <GhostBtn onClick={onManage}>Manage stages</GhostBtn>}</span>}>
      <ol className="space-y-1">
        {names.map((name, i) => {
          const d = stageDetailsFor(project, name);
          const r: StageRow = { key: name, name, ...d };
          const v = stageProgress(d);
          const current = name === project.stage;
          return (
            <li key={name} aria-current={current ? "step" : undefined}
              className={cn("flex items-center gap-3 rounded-[12px] px-2 py-2", current && "bg-surface shadow-[0_0_0_1px_var(--hairline),0_4px_12px_-8px_oklch(0.2_0_0/0.18)] dark:bg-foreground/[0.05]")}>
              <StageMark n={i + 1} done={d.status === "completed"} current={current} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2"><span className={cn("type-subhead truncate", current ? "font-semibold" : "font-medium")}>{name}</span>{current && <span className="type-footnote text-muted-foreground">Current</span>}</span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"><span className="bg-progress block h-full rounded-full" style={{ width: `${v}%` }} /></span>
              </span>
              <StatusTag r={r} />
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
