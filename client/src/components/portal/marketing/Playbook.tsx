// Playbook: a one-page marketing brief written like a document, plus the links you open often.
import { useState } from "react";
import { ExternalLink, Plus, X } from "lucide-react";
import { playbookSections, type PlaybookKey, type QuickLink } from "@/data/marketing";
import { fieldCls, InkBtn } from "../Forms";
import { haptic } from "../Sheet";
import { Surface } from "./kit";
import { newId, useBoard } from "./store";

/** Writes in place and saves when you click away. */
function Block({ id, title, hint, value, onSave }: { id: PlaybookKey; title: string; hint: string; value: string; onSave: (id: PlaybookKey, v: string) => void }) {
  const [text, setText] = useState(value);
  const [from, setFrom] = useState(value);
  if (from !== value) { setFrom(value); setText(value); } // changed elsewhere (another teammate, a refresh)
  return (
    <section className="py-4 first:pt-1">
      <h3 className="type-headline">{title}</h3>
      <textarea value={text} maxLength={4000} rows={2} aria-label={title} placeholder={hint} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== value) onSave(id, text); }}
        className="type-body mt-1 w-full resize-none rounded-[10px] bg-transparent px-2 py-1.5 outline-none [field-sizing:content] [margin-inline:-8px] [width:calc(100%+16px)] placeholder:text-muted-foreground/70 hover:bg-foreground/[0.03] focus:bg-foreground/[0.04]" />
    </section>
  );
}

export function PlaybookTab({ onToast }: { onToast: (m: string) => void }) {
  const { board, update } = useBoard();
  const playbook = board.playbook ?? {};
  const links = playbook.links ?? [];
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const full = url.trim() && !/^https?:\/\//i.test(url.trim()) ? `https://${url.trim()}` : url.trim().replace(/^https?/i, (s) => s.toLowerCase());
  const valid = !!label.trim() && /^https?:\/\/[^\s.]+\.[^\s]+$/.test(full) && links.length < 30;
  const setLinks = (next: (l: QuickLink[]) => QuickLink[]) => update((b) => ({ playbook: { ...b.playbook, links: next(b.playbook?.links ?? []) } }));
  const add = () => {
    if (!valid) return;
    setLinks((l) => [...l, { id: newId("link"), label: label.trim(), url: full }]);
    setLabel(""); setUrl(""); haptic(14); onToast("Link added");
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <Surface className="!p-5 sm:!p-7">
        <div className="divide-y divide-[var(--hairline)]">
          {playbookSections.map((s) => <Block key={s.id} id={s.id} title={s.title} hint={s.hint} value={playbook[s.id] ?? ""} onSave={(id, v) => update((b) => ({ playbook: { ...b.playbook, [id]: v } }))} />)}
        </div>
      </Surface>
      <Surface>
        <h3 className="type-headline px-1">Quick links</h3>
        <ul className="mt-2">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-1 border-b border-[var(--hairline)] last:border-0">
              <a href={/^https?:\/\//.test(l.url) ? l.url : undefined} target="_blank" rel="noopener noreferrer" className="type-callout flex h-11 min-w-0 flex-1 items-center gap-2.5 px-1"><ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{l.label}</span></a>
              <button type="button" aria-label={`Remove ${l.label}`} onClick={() => setLinks((x) => x.filter((y) => y.id !== l.id))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
        {!links.length && <p className="type-subhead px-1 py-2 text-muted-foreground">Portfolio, ads manager, brand folder.</p>}
        <div className="mt-3 space-y-2">
          <input value={label} maxLength={80} aria-label="Link name" placeholder="Name" onChange={(e) => setLabel(e.target.value)} className={fieldCls} />
          <input value={url} maxLength={500} aria-label="Link address" placeholder="https://" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} className={fieldCls} />
          <InkBtn full onClick={add} disabled={!valid}><Plus className="h-4 w-4" />Add link</InkBtn>
        </div>
      </Surface>
    </div>
  );
}
