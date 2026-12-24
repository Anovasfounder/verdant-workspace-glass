// Ads workspace: every campaign with its budget, spend and results, typed in from the ads manager.
import { removeWithUndo } from "../UndoToast";
import { AnimatePresence } from "framer-motion";
import { useState } from "react";
import { CircleDot, Goal, IndianRupee, Megaphone, MousePointerClick, Rss, UserPlus } from "lucide-react";
import { adObjectives, adPlatforms, adStages, costPer, dayKey, type Ad } from "@/data/marketing";
import { Label, Modal, areaCls, fieldCls, inr } from "../Forms";
import { SearchBox } from "../SearchBox";
import { haptic } from "../Sheet";
import { Segmented } from "../Widgets";
import { NewButton, NumberField, PageFooter, Select, Surface, Table, Tag, Toolbar, type Column } from "./kit";
import { newId, putBack, upsert, useBoard } from "./store";

const stage = (id: Ad["status"]) => adStages.find((s) => s.id === id)!;
const money = (n: number | null) => (n === null ? "–" : inr(n));

const columns: Column<Ad>[] = [
  { key: "name", label: "Campaign", icon: <Megaphone />, value: (a) => a.name.toLowerCase(), render: (a) => a.name, className: "min-w-[200px]" },
  { key: "status", label: "Status", icon: <CircleDot />, value: (a) => adStages.findIndex((s) => s.id === a.status), render: (a) => <Tag tone={stage(a.status).tag}>{stage(a.status).label}</Tag> },
  { key: "platform", label: "Platform", icon: <Rss />, value: (a) => a.platform, render: (a) => <Tag>{a.platform}</Tag> },
  { key: "objective", label: "Objective", icon: <Goal />, value: (a) => a.objective, render: (a) => a.objective },
  { key: "budget", label: "Per day", align: "right", value: (a) => a.budget, render: (a) => inr(a.budget) },
  { key: "spend", label: "Spent", icon: <IndianRupee />, align: "right", value: (a) => a.spend, render: (a) => inr(a.spend) },
  { key: "clicks", label: "Clicks", icon: <MousePointerClick />, align: "right", value: (a) => a.clicks, render: (a) => a.clicks.toLocaleString("en-IN") },
  { key: "cpc", label: "Per click", align: "right", value: (a) => costPer(a.spend, a.clicks) ?? Infinity, render: (a) => money(costPer(a.spend, a.clicks)) },
  { key: "leads", label: "Leads", icon: <UserPlus />, align: "right", value: (a) => a.leads, render: (a) => a.leads },
  { key: "cpl", label: "Per lead", align: "right", value: (a) => costPer(a.spend, a.leads) ?? Infinity, render: (a) => money(costPer(a.spend, a.leads)) },
];

export function AdsTab({ onToast }: { onToast: (m: string) => void }) {
  const { board, update, now } = useBoard();
  const [filter, setFilter] = useState<"all" | Ad["status"]>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Ad | null>(null);
  const ads = board.ads ?? [];
  const needle = q.trim().toLowerCase();
  const list = ads.filter((a) => (filter === "all" || a.status === filter) && (!needle || `${a.name} ${a.audience} ${a.platform}`.toLowerCase().includes(needle)));
  const spend = list.reduce((s, a) => s + a.spend, 0);
  const leads = list.reduce((s, a) => s + a.leads, 0);
  const blank = (): Ad => ({ id: "", name: "", platform: "Meta", objective: "Leads", status: "draft", budget: 0, spend: 0, clicks: 0, leads: 0, start: dayKey(now), end: "", audience: "", copy: "", notes: "" });
  const save = (a: Ad) => {
    update((b) => ({ ads: upsert(b.ads ?? [], a.id ? a : { ...a, id: newId("ad") }) }));
    setOpen(null); haptic(14); onToast(a.id ? "Saved" : "Campaign added");
  };
  const remove = (id: string) => {
    const a = (board.ads ?? []).find((x) => x.id === id), at = (board.ads ?? []).findIndex((x) => x.id === id);
    if (!a) return;
    void removeWithUndo({ title: `Delete ${a.name || "this campaign"}?`, confirm: "Delete campaign", done: "Campaign deleted",
      remove: () => { update((b) => ({ ads: (b.ads ?? []).filter((x) => x.id !== id) })); setOpen(null); },
      undo: () => update((b) => ({ ads: putBack(b.ads ?? [], a, at) })) });
  };
  return (
    <Surface>
      <Toolbar>
        <Segmented id="mk-ads" size="sm" value={filter} onChange={setFilter} items={[{ id: "all", label: "All" }, ...adStages.map((s) => ({ id: s.id, label: s.label }))]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search campaigns" className="order-last w-full sm:order-none sm:w-64" suggestions={ads.map((a) => ({ label: a.name, hint: a.platform }))} />
        <NewButton onClick={() => setOpen(blank())}>New campaign</NewButton>
      </Toolbar>
      <Table columns={columns} rows={list} onOpen={setOpen} onAdd={() => setOpen(blank())} addLabel="New campaign" empty={ads.length ? "Nothing matches." : "Add a campaign to see what each lead costs you."} />
      {list.length > 0 && <p className="type-footnote mt-2 px-3 text-muted-foreground">{inr(spend)} spent · {leads} lead{leads === 1 ? "" : "s"}{leads ? ` · ${money(costPer(spend, leads))} per lead` : ""}. Numbers are the ones you enter; ad accounts aren't connected.</p>}
      <AnimatePresence>{open && <AdPage key={open.id || "new"} ad={open} onClose={() => setOpen(null)} onSave={save} onDelete={remove} />}</AnimatePresence>
    </Surface>
  );
}

function AdPage({ ad, onClose, onSave, onDelete }: { ad: Ad; onClose: () => void; onSave: (a: Ad) => void; onDelete: (id: string) => void }) {
  const [a, setA] = useState(ad);
  const set = <K extends keyof Ad>(k: K, v: Ad[K]) => setA((x) => ({ ...x, [k]: v }));
  const valid = a.name.trim().length >= 3;
  const save = () => { if (valid) onSave({ ...a, name: a.name.trim() }); };
  return (
    <Modal size="lg" label={ad.id ? "Campaign" : "New campaign"} title={ad.id ? "Campaign" : "New campaign"} icon={<Megaphone />} onClose={onClose}
      footer={<PageFooter onDelete={ad.id ? () => onDelete(ad.id) : undefined} onCancel={onClose} onSave={save} disabled={!valid} />}>
      <input autoFocus={!ad.id} value={a.name} maxLength={120} aria-label="Campaign name" onChange={(e) => set("name", e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()}
        placeholder="Untitled campaign" className="type-title-2 w-full bg-transparent outline-none placeholder:text-muted-foreground/60" />
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Label label="Status"><Select value={a.status} onChange={(v) => set("status", v)} items={adStages} /></Label>
        <Label label="Platform"><Select value={a.platform} onChange={(v) => set("platform", v)} items={adPlatforms} /></Label>
        <Label label="Objective"><Select value={a.objective} onChange={(v) => set("objective", v)} items={adObjectives} /></Label>
        <Label label="Budget per day (₹)"><NumberField value={a.budget} onChange={(v) => set("budget", v)} /></Label>
        <Label label="Starts"><input type="date" value={a.start} onChange={(e) => set("start", e.target.value)} className={fieldCls} /></Label>
        <Label label="Ends" hint="Optional"><input type="date" value={a.end} onChange={(e) => set("end", e.target.value)} className={fieldCls} /></Label>
      </div>
      <p className="type-callout mt-6 font-semibold">Results so far</p>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Label label="Spent (₹)"><NumberField value={a.spend} onChange={(v) => set("spend", v)} /></Label>
        <Label label="Clicks"><NumberField value={a.clicks} onChange={(v) => set("clicks", v)} /></Label>
        <Label label="Leads"><NumberField value={a.leads} onChange={(v) => set("leads", v)} /></Label>
      </div>
      <Label label="Audience" className="mt-4"><input value={a.audience} maxLength={500} onChange={(e) => set("audience", e.target.value)} placeholder="Who sees it: place, age, interests" className={fieldCls} /></Label>
      <Label label="Ad copy" className="mt-4"><textarea value={a.copy} maxLength={2000} rows={4} onChange={(e) => set("copy", e.target.value)} placeholder="Headline, primary text and call to action" className={areaCls} /></Label>
      <Label label="Notes" className="mt-4"><textarea value={a.notes} maxLength={2000} rows={3} onChange={(e) => set("notes", e.target.value)} placeholder="What worked, what to change next" className={areaCls} /></Label>
    </Modal>
  );
}
