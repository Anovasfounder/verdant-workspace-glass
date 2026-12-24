// Resources: messages to copy and send. Open one to fill its blanks, or write your own.
import { removeWithUndo } from "../UndoToast";
import { AnimatePresence } from "framer-motion";
import { useState } from "react";
import { Copy, FileText, Pencil } from "lucide-react";
import { blanksIn, fillBlanks, knownBlanks, splitBlanks, starterTemplates, templateKinds, type Template, type TemplateKind } from "@/data/templates";
import { useWorkspaceData } from "@/data/workspace";
import { useMyName } from "@/lib/profile";
import { useSession } from "@/lib/session";
import { GhostBtn, InkBtn, Label, Modal, areaCls, fieldCls } from "../Forms";
import { SearchBox } from "../SearchBox";
import { haptic } from "../Sheet";
import { Segmented } from "../Widgets";
import { NewButton, PageFooter, Select, Surface, Tag, Toolbar } from "./kit";
import { newId, putBack, upsert, useBoard } from "./store";

const isStarter = (t: Template) => t.id.startsWith("starter-");

export function ResourcesTab({ onToast }: { onToast: (m: string) => void }) {
  const { board, update, demo } = useBoard();
  const page = useWorkspaceData().marketing.page;
  const myName = useMyName();
  const workspace = useSession()?.workspace;
  const known = knownBlanks(demo ? page.owner : myName, demo ? page.name : (workspace ?? ""));
  const [filter, setFilter] = useState<"all" | TemplateKind>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ template: Template; editing: boolean } | null>(null);
  const all = [...(board.templates ?? []), ...starterTemplates];
  const needle = q.trim().toLowerCase();
  const list = all.filter((t) => (filter === "all" || t.kind === filter) && (!needle || `${t.title} ${t.subject} ${t.body}`.toLowerCase().includes(needle)));
  const copy = (text: string, done: string) => {
    haptic(14);
    if (!navigator.clipboard) { onToast("Couldn't copy. Select the text instead."); return; }
    navigator.clipboard.writeText(text).then(() => onToast(done), () => onToast("Couldn't copy. Select the text instead."));
  };
  const save = (t: Template) => {
    const own = t.id && !isStarter(t);
    update((b) => ({ templates: upsert(b.templates ?? [], own ? t : { ...t, id: newId("tpl") }) }));
    setOpen(null); haptic(14); onToast(own ? "Saved" : "Template added");
  };
  const remove = (id: string) => {
    const t = (board.templates ?? []).find((x) => x.id === id), at = (board.templates ?? []).findIndex((x) => x.id === id);
    if (!t) return;
    void removeWithUndo({ title: `Delete ${t.title || "this template"}?`, confirm: "Delete template", done: "Template deleted",
      remove: () => { update((b) => ({ templates: (b.templates ?? []).filter((x) => x.id !== id) })); setOpen(null); },
      undo: () => update((b) => ({ templates: putBack(b.templates ?? [], t, at) })) });
  };
  return (
    <Surface>
      <Toolbar>
        <Segmented id="mk-res" size="sm" value={filter} onChange={setFilter} items={[{ id: "all", label: "All" }, ...templateKinds.map((k) => ({ id: k, label: k }))]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search templates" className="order-last w-full sm:order-none sm:w-64" suggestions={all.map((t) => ({ label: t.title, hint: t.kind }))} />
        <NewButton onClick={() => setOpen({ template: { id: "", kind: filter === "all" ? "Cold outreach" : filter, title: "", subject: "", body: "" }, editing: true })}>New template</NewButton>
      </Toolbar>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((t) => (
          <li key={t.id} className="flex min-w-0 flex-col rounded-[20px] bg-foreground/[0.04] p-4">
            <button type="button" onClick={() => { haptic(); setOpen({ template: t, editing: false }); }} className="flex min-w-0 flex-1 flex-col items-start text-left">
              <span className="flex items-center gap-1.5"><Tag>{t.kind}</Tag>{!isStarter(t) && <Tag tone="tag-mint">Yours</Tag>}</span>
              <span className="type-callout mt-3 font-semibold">{t.title}</span>
              {t.subject && <span className="type-footnote mt-0.5 line-clamp-1 text-muted-foreground">Subject: {fillBlanks(t.subject, known)}</span>}
              <span className="type-subhead mt-2 line-clamp-3 whitespace-pre-line text-muted-foreground">{fillBlanks(t.body, known)}</span>
            </button>
            <button type="button" aria-label={`Copy ${t.title}`} onClick={() => copy(fillBlanks(t.body, known), "Message copied")}
              className="type-subhead mt-3 flex h-9 w-fit items-center gap-1.5 self-end rounded-full bg-ink px-3.5 font-medium text-ink-foreground"><Copy className="h-3.5 w-3.5" />Copy</button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="type-subhead px-3 py-8 text-center text-muted-foreground">Nothing matches.</p>}
      <AnimatePresence>
        {open && (open.editing
          ? <TemplateEditor key="edit" template={open.template} onClose={() => setOpen(null)} onSave={save} onDelete={remove} />
          : <TemplateView key={open.template.id} template={open.template} known={known} onClose={() => setOpen(null)} onCopy={copy}
              onEdit={() => setOpen({ template: isStarter(open.template) ? { ...open.template, id: "" } : open.template, editing: true })} />)}
      </AnimatePresence>
    </Surface>
  );
}

/** The text with blanks marked: filled ones show the value, empty ones stay highlighted. */
function Filled({ text, values }: { text: string; values: Record<string, string> }) {
  return <>{splitBlanks(text).map((part, i) => {
    if (!(i % 2)) return part;
    const value = fillBlanks(part, values);
    return <mark key={i} className={`rounded-[5px] px-0.5 text-foreground ${value === part ? "bg-[oklch(0.82_0.15_85/0.35)]" : "bg-foreground/[0.08]"}`}>{value}</mark>;
  })}</>;
}

function TemplateView({ template: t, known, onClose, onCopy, onEdit }: {
  template: Template; known: Record<string, string>; onClose: () => void; onCopy: (text: string, done: string) => void; onEdit: () => void;
}) {
  const [values, setValues] = useState(known);
  const blanks = blanksIn(`${t.subject}\n${t.body}`);
  return (
    <Modal size="lg" label={t.title} title={t.title} sub={t.kind} icon={<FileText />} onClose={onClose}
      footer={<>
        <GhostBtn onClick={onEdit}><Pencil className="h-4 w-4" />{isStarter(t) ? "Make my own" : "Edit"}</GhostBtn>
        <span className="flex-1" />
        {t.subject && <GhostBtn onClick={() => onCopy(fillBlanks(t.subject, values), "Subject copied")}>Copy subject</GhostBtn>}
        <InkBtn onClick={() => onCopy(fillBlanks(t.body, values), "Message copied")}><Copy className="h-4 w-4" />Copy message</InkBtn>
      </>}>
      {blanks.length > 0 && (
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          {blanks.map((b) => (
            <Label key={b.key} label={b.label}>
              <input value={values[b.key] ?? ""} maxLength={300} onChange={(e) => setValues((v) => ({ ...v, [b.key]: e.target.value }))} className={fieldCls} />
            </Label>
          ))}
        </div>
      )}
      <div className="rounded-[16px] bg-foreground/[0.04] p-4">
        {t.subject && <p className="type-callout mb-3 border-b border-[var(--hairline)] pb-3 font-semibold"><Filled text={t.subject} values={values} /></p>}
        <p className="type-body whitespace-pre-wrap break-words"><Filled text={t.body} values={values} /></p>
      </div>
    </Modal>
  );
}

function TemplateEditor({ template, onClose, onSave, onDelete }: { template: Template; onClose: () => void; onSave: (t: Template) => void; onDelete: (id: string) => void }) {
  const [t, setT] = useState(template);
  const set = <K extends keyof Template>(k: K, v: Template[K]) => setT((x) => ({ ...x, [k]: v }));
  const valid = t.title.trim().length >= 3 && !!t.body.trim();
  const save = () => { if (valid) onSave({ ...t, title: t.title.trim(), subject: t.subject.trim(), body: t.body.trim() }); };
  const name = template.id ? "Edit template" : "New template";
  return (
    <Modal size="lg" label={name} title={name} icon={<FileText />} onClose={onClose}
      footer={<PageFooter onDelete={template.id ? () => onDelete(template.id) : undefined} onCancel={onClose} onSave={save} disabled={!valid} />}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Label label="Name"><input autoFocus={!template.id} value={t.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="Follow-up after a demo" className={fieldCls} /></Label>
        <Label label="Type"><Select value={t.kind} onChange={(v) => set("kind", v)} items={templateKinds} /></Label>
      </div>
      <Label label="Subject" hint="Leave empty for WhatsApp or DMs" className="mt-4"><input value={t.subject} maxLength={300} onChange={(e) => set("subject", e.target.value)} className={fieldCls} /></Label>
      <Label label="Message" hint="Write blanks in brackets, like [First Name]" className="mt-4"><textarea value={t.body} maxLength={6000} rows={14} onChange={(e) => set("body", e.target.value)} placeholder="Hi [First Name]," className={areaCls} /></Label>
    </Modal>
  );
}
