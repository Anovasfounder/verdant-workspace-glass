"use client";

// A project's links (preview, Figma, live page): add, open, remove, and post one to the client as
// an update in their Messages.
import { removeWithUndo } from "./UndoToast";
import { useState } from "react";
import { ArrowUpRight, Link2, Plus, Send } from "lucide-react";
import { MAX_MESSAGE } from "@/lib/messages";
import type { ProjectFull } from "@/data/projects";
import { updateProject } from "@/lib/data-actions";
import { projectsStore } from "@/lib/session";
import { toast } from "@/lib/pipeline-store";
import { sendUpdate } from "@/lib/studio-chat";
import { DeleteButton } from "./DeleteButton";
import { GhostBtn, InkBtn, Label, Panel, fieldCls } from "./Forms";
import { webAddress } from "./LinkText";

export function ProjectLinks({ p, canEdit, canSend }: { p: ProjectFull; canEdit: boolean; canSend: boolean }) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const href = webAddress(url);
  const add = async () => {
    if (!href || busy) return;
    setBusy(true);
    const ok = await updateProject(p.id, { links: [...p.links, { label: label.trim() || new URL(href).hostname.replace(/^www\./, ""), url: href }] });
    setBusy(false);
    if (ok) { setLabel(""); setUrl(""); setAdding(false); }
  };
  const send = async (l: { label: string; url: string }) => {
    const link = webAddress(l.url);
    if (!link || busy) return;
    setBusy(true);
    const ok = await sendUpdate(p.clientId, `${note.trim() || `${l.label} is ready to look at.`} ${link}`);
    setBusy(false);
    toast.show(ok ? `Sent to ${p.client} in Messages` : "Couldn't send it. Check your connection and try again.");
    if (ok) { setSending(null); setNote(""); }
  };
  return (
    <Panel title="Links" right={canEdit && !adding ? <button type="button" onClick={() => setAdding(true)} className="type-footnote flex h-8 items-center gap-1 rounded-full px-2 font-medium hover:bg-foreground/[0.05]"><Plus className="h-3.5 w-3.5" />Add a link</button> : undefined}>
      <ul className="space-y-2">
        {p.links.map((l, i) => {
          const link = webAddress(l.url);
          const key = `${l.url}-${i}`;
          return (
            <li key={key} className="capsule rounded-[18px] px-3 py-2">
              <div className="flex items-center gap-3">
                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1"><span className="type-subhead block truncate font-medium">{l.label}</span><span className="type-footnote block truncate text-muted-foreground">{l.url}</span></span>
                {canSend && link && <button type="button" onClick={() => { setSending(sending === key ? null : key); setNote(""); }} aria-expanded={sending === key} className="type-footnote flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium hover:bg-foreground/[0.06]"><Send className="h-3.5 w-3.5" />Send to client</button>}
                {link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${l.label}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-foreground/[0.06]"><ArrowUpRight className="h-4 w-4" /></a>}
                {canEdit && <DeleteButton iconOnly aria-label={`Remove ${l.label}`} onClick={() => void removeWithUndo({ title: `Remove ${l.label}?`, confirm: "Remove link", done: "Link removed",
                  remove: () => void updateProject(p.id, { links: p.links.filter((_, k) => k !== i) }),
                  undo: () => { const now = projectsStore.get().find((x) => x.id === p.id)?.links ?? []; if (!now.some((x) => x.url === l.url)) void updateProject(p.id, { links: [...now.slice(0, i), l, ...now.slice(i)] }); } })} />}
              </div>
              {sending === key && (
                <form className="mt-2 flex flex-wrap gap-2 pb-1" onSubmit={(e) => { e.preventDefault(); void send(l); }}>
                  <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={Math.min(1000, MAX_MESSAGE - 600)} placeholder={`${l.label} is ready to look at.`} aria-label="Message with the link" className={`${fieldCls} min-w-[200px] flex-1`} />
                  <InkBtn type="submit" disabled={busy}>{busy ? "Sending…" : "Send update"}</InkBtn>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      {!p.links.length && !adding && <p className="type-footnote text-muted-foreground">No links yet. Keep the preview, designs and live page here, and send them to {p.client} in one tap.</p>}
      {adding && (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <Label label="Name" hint="Optional"><input autoFocus value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder="Preview" className={fieldCls} /></Label>
            <Label label="Web address"><input value={url} maxLength={600} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" className={fieldCls} /></Label>
          </div>
          <div className="flex justify-end gap-2"><GhostBtn onClick={() => setAdding(false)}>Cancel</GhostBtn><InkBtn type="submit" disabled={!href || busy}>Add link</InkBtn></div>
        </form>
      )}
    </Panel>
  );
}
