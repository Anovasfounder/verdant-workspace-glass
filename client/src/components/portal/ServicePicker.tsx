import { Plus } from "lucide-react";
import { useState } from "react";
import { MAX_SERVICES, SERVICE_LENGTH, addService } from "@/data/business";
import { SERVICES } from "@/data/onboarding";
import { Chips, fieldCls } from "./Forms";

/** A box to type a service of your own. Enter adds it instead of sending the form around it. */
export function ServiceInput({ list, onChange }: { list: string[]; onChange: (next: string[]) => void }) {
  const [text, setText] = useState("");
  const next = addService(list, text);
  const full = list.length >= MAX_SERVICES;
  const add = () => { if (next !== list) { onChange(next); setText(""); } };
  return (
    <div>
      <div className="flex gap-2">
        <input value={text} maxLength={SERVICE_LENGTH} disabled={full} onChange={(e) => setText(e.target.value)} aria-label="Add your own service"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Add your own, e.g. Video editing" className={`${fieldCls} min-w-0 flex-1`} />
        <button type="button" onClick={add} disabled={next === list} aria-label="Add service"
          className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground transition-transform active:scale-95 disabled:opacity-40"><Plus className="h-5 w-5" /></button>
      </div>
      {full ? <p className="type-footnote mt-1.5 text-muted-foreground">That's the most a list can hold ({MAX_SERVICES}).</p>
        : text.trim() && next === list ? <p className="type-footnote mt-1.5 text-muted-foreground">Already on the list</p> : null}
    </div>
  );
}

/** Sign-up and the agency setup: tap the suggestions, or add services of your own. */
export function ServicePicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const items = [...SERVICES, ...value.filter((x) => !(SERVICES as readonly string[]).includes(x))];
  return (
    <div className="space-y-3">
      <Chips multi items={items} value={value} onChange={(s) => onChange(value.includes(s) ? value.filter((x) => x !== s) : addService(value, s))} />
      <ServiceInput list={value} onChange={onChange} />
    </div>
  );
}
