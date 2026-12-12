import { useState, type KeyboardEvent } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { GripVertical, Plus, X } from "lucide-react";
import { MAX_STAGE_NAME, MAX_STAGES, stageNameError, stageTemplates } from "@/data/project-stages";
import { uid } from "@/lib/store";
import { cn } from "@/lib/utils";
import { GhostBtn, QuickPicks, fieldCls } from "./Forms";

/**
 * The stage list in the New project wizard: pick a template, then rename, reorder,
 * remove or add stages. Status, progress and tasks come later, in Edit project → Stages.
 */
interface Row { key: string; name: string }
const toRows = (names: string[]): Row[] => names.map((name) => ({ key: uid("st"), name }));

export function StageListInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(value));
  const [adding, setAdding] = useState("");
  const [tried, setTried] = useState(false);
  // A template or a type change replaced the list from outside: start fresh rows.
  const shown = rows.map((r) => r.name).join("\n") === value.join("\n") ? rows : toRows(value);
  if (shown !== rows) setRows(shown);

  const update = (next: Row[]) => { setRows(next); onChange(next.map((r) => r.name)); };
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= shown.length) return;
    const next = [...shown];
    [next[i], next[j]] = [next[j]!, next[i]!];
    update(next);
  };
  const addRow = { key: "__new", name: adding };
  const addError = adding.trim() ? stageNameError(shown, addRow) : tried ? "Type a name for the new stage" : null;
  const add = () => {
    setTried(true);
    if (stageNameError(shown, addRow) || shown.length >= MAX_STAGES) return;
    update([...shown, { key: uid("st"), name: adding.trim() }]);
    setAdding("");
    setTried(false);
  };
  const template = stageTemplates.find((t) => t.stages.join("\n") === value.join("\n"))?.id;

  return (
    <div>
      <p className="type-footnote mb-1 text-muted-foreground">Start from a template, then rename, drag to reorder or add your own.</p>
      <QuickPicks items={stageTemplates.map((t) => t.id)} value={template} onPick={(id) => onChange([...stageTemplates.find((t) => t.id === id)!.stages])}
        format={(id) => stageTemplates.find((t) => t.id === id)!.label} />
      <Reorder.Group axis="y" values={shown} onReorder={update} className="mt-3 space-y-1.5">
        {shown.map((r, i) => (
          <StageLine key={r.key} r={r} i={i} rows={shown} onMove={(by) => move(i, by)}
            onRename={(name) => update(shown.map((x) => (x.key === r.key ? { ...x, name } : x)))}
            onRemove={shown.length > 1 ? () => update(shown.filter((x) => x.key !== r.key)) : undefined} />
        ))}
      </Reorder.Group>
      <div className="mt-2 flex gap-2">
        <input value={adding} maxLength={MAX_STAGE_NAME} onChange={(e) => setAdding(e.target.value)} disabled={shown.length >= MAX_STAGES}
          placeholder={shown.length >= MAX_STAGES ? `Up to ${MAX_STAGES} stages` : "Add a stage"} aria-label="New stage name" aria-invalid={!!addError}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} className={fieldCls} />
        <GhostBtn onClick={add} disabled={shown.length >= MAX_STAGES}><Plus className="h-4 w-4" />Add</GhostBtn>
      </div>
      {addError && <p className="type-footnote mt-1.5 text-destructive">{addError}</p>}
    </div>
  );
}

function StageLine({ r, i, rows, onMove, onRename, onRemove }: {
  r: Row; i: number; rows: Row[]; onMove: (by: number) => void; onRename: (name: string) => void; onRemove: (() => void) | undefined;
}) {
  const controls = useDragControls();
  const error = stageNameError(rows, r);
  const label = r.name.trim() || `Stage ${i + 1}`;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowUp") { e.preventDefault(); onMove(-1); }
    if (e.key === "ArrowDown") { e.preventDefault(); onMove(1); }
  };
  return (
    <Reorder.Item value={r} dragListener={false} dragControls={controls}
      className={cn("rounded-[10px] border bg-surface dark:bg-foreground/[0.04]", error ? "border-destructive" : "border-foreground/12")}>
      <div className="flex items-center gap-1.5 py-1 pl-1 pr-1">
        <button type="button" onPointerDown={(e) => controls.start(e)} onKeyDown={onKey} aria-label={`Move ${label}. Use the up and down arrow keys.`}
          className="grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-[8px] text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground active:cursor-grabbing">
          <GripVertical className="h-4 w-4" />
        </button>
        <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-[11px] font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
        <input value={r.name} maxLength={MAX_STAGE_NAME} onChange={(e) => onRename(e.target.value)} aria-label={`Stage ${i + 1} name`} aria-invalid={!!error}
          className="type-subhead h-10 min-w-0 flex-1 rounded-[8px] border border-transparent bg-transparent px-2 font-medium outline-none transition-colors hover:border-foreground/15 focus:border-ink" />
        {i === 0 && <span className="type-footnote hidden shrink-0 text-muted-foreground sm:inline">Starts here</span>}
        <button type="button" onClick={onRemove} disabled={!onRemove} aria-label={`Remove ${label}`} title={onRemove ? `Remove ${label}` : "A project needs at least one stage"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-destructive disabled:opacity-30">
          <X className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="type-footnote px-3 pb-2 text-destructive">{error}</p>}
    </Reorder.Item>
  );
}
