// Content workspace: every idea from first note to published, as a board, a table or a calendar.
import { removeWithUndo } from "../UndoToast";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, type DragEvent } from "react";
import { AlignLeft, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleDot, ExternalLink, FileText, LayoutGrid, Plus, Rss, Shapes, Target } from "lucide-react";
import {
  contentGoals, contentStages, dayKey, formats, platformColor, platforms, stageOf,
  type ContentStage, type PlannedPost, type Platform,
} from "@/data/marketing";
import { Label, Modal, areaCls, fieldCls, intent } from "../Forms";
import { SearchBox } from "../SearchBox";
import { haptic } from "../Sheet";
import { Segmented } from "../Widgets";
import { tabSwap } from "../reveal";
import { Dot, NewButton, NumberField, PageFooter, Select, Surface, Table, Tag, Toolbar, type Column } from "./kit";
import { newId, putBack, upsert, useBoard } from "./store";

type View = "board" | "table" | "calendar";

const stage = (id: ContentStage) => contentStages.find((s) => s.id === id)!;
const shortDay = (day: string) => (day ? new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "No date");
const draft = (day = "", status: ContentStage = "idea"): PlannedPost => ({ id: "", platform: "Instagram", title: "", day, time: "10:00", status, format: "Post", goal: "Get leads" });

export function ContentTab({ onToast }: { onToast: (m: string) => void }) {
  const { board, update, now } = useBoard();
  const [view, setView] = useState<View>("board");
  const [channel, setChannel] = useState<"All" | Platform>("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<PlannedPost | null>(null);

  // "Schedule a post" in the + menu opens a new page straight away.
  const want = intent.use();
  useEffect(() => { if (want === "new-post" && intent.take("new-post")) setOpen(draft(dayKey(now), "scheduled")); }, [want]); // eslint-disable-line react-hooks/exhaustive-deps

  const posts = board.posts;
  const needle = q.trim().toLowerCase();
  const list = posts.filter((p) => (channel === "All" || p.platform === channel) && (!needle || `${p.title} ${p.notes ?? ""} ${p.goal ?? ""}`.toLowerCase().includes(needle)));

  const save = (p: PlannedPost) => {
    update((b) => ({ posts: upsert(b.posts, p.id ? p : { ...p, id: newId("post") }) }));
    setOpen(null); haptic(14); onToast(p.id ? "Saved" : "Added");
  };
  const remove = (id: string) => {
    const p = board.posts.find((x) => x.id === id), at = board.posts.findIndex((x) => x.id === id);
    if (!p) return;
    void removeWithUndo({ title: `Delete ${p.title || "this post"}?`, confirm: "Delete post", done: "Post deleted",
      remove: () => { update((b) => ({ posts: b.posts.filter((x) => x.id !== id) })); setOpen(null); },
      undo: () => update((b) => ({ posts: putBack(b.posts, p, at) })) });
  };
  const move = (id: string, status: ContentStage) => {
    const post = posts.find((p) => p.id === id);
    if (!post || stageOf(post) === status) return;
    haptic();
    update((b) => ({ posts: b.posts.map((p) => (p.id === id ? { ...p, status } : p)) }));
  };

  return (
    <Surface>
      <Toolbar>
        <Segmented id="mk-view" size="sm" value={view} onChange={setView} items={[
          { id: "board", label: <><LayoutGrid className="h-3.5 w-3.5" />Board</> },
          { id: "table", label: <><AlignLeft className="h-3.5 w-3.5" />Table</> },
          { id: "calendar", label: <><CalendarDays className="h-3.5 w-3.5" />Calendar</> },
        ]} />
        <span className="relative">
        <select value={channel} aria-label="Channel" onChange={(e) => setChannel(e.target.value as "All" | Platform)} className="capsule type-subhead h-10 appearance-none rounded-full bg-transparent pl-4 pr-9">
          <option value="All">All channels</option>
          {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </span>
        <SearchBox value={q} onChange={setQ} placeholder="Search content" className="order-last w-full sm:order-none sm:w-64" suggestions={posts.map((p) => ({ label: p.title, hint: p.platform }))} />
        <NewButton onClick={() => setOpen(draft())}>New</NewButton>
      </Toolbar>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} {...tabSwap}>
          {view === "board" && <Board posts={list} onOpen={setOpen} onMove={move} onAdd={(s) => setOpen(draft("", s))} />}
          {view === "table" && <Table columns={columns} rows={list} onOpen={setOpen} onAdd={() => setOpen(draft())} addLabel="New content" empty={posts.length ? "Nothing matches." : "Write down your first idea. It can get a date later."} />}
          {view === "calendar" && <Calendar posts={list} now={now} onOpen={setOpen} onAdd={(day) => setOpen(draft(day, "scheduled"))} />}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>{open && <PostPage key={open.id || "new"} post={open} onClose={() => setOpen(null)} onSave={save} onDelete={remove} />}</AnimatePresence>
    </Surface>
  );
}

const columns: Column<PlannedPost>[] = [
  { key: "title", label: "Title", icon: <FileText />, value: (p) => p.title.toLowerCase(), render: (p) => p.title, className: "min-w-[220px]" },
  { key: "status", label: "Status", icon: <CircleDot />, value: (p) => contentStages.findIndex((s) => s.id === stageOf(p)), render: (p) => <Tag tone={stage(stageOf(p)).tag}>{stage(stageOf(p)).label}</Tag> },
  { key: "channel", label: "Channel", icon: <Rss />, value: (p) => p.platform, render: (p) => <span className="flex items-center gap-2"><Dot color={platformColor[p.platform]} />{p.platform}</span> },
  { key: "format", label: "Format", icon: <Shapes />, value: (p) => p.format ?? "", render: (p) => (p.format ? <Tag>{p.format}</Tag> : "") },
  { key: "goal", label: "Goal", icon: <Target />, value: (p) => p.goal ?? "", render: (p) => p.goal ?? "" },
  { key: "day", label: "Date", icon: <CalendarDays />, value: (p) => p.day || "9999", render: (p) => <span className={p.day ? "" : "text-muted-foreground"}>{shortDay(p.day)}</span> },
  { key: "views", label: "Views", align: "right", value: (p) => p.views ?? 0, render: (p) => p.views?.toLocaleString("en-IN") ?? "" },
  { key: "leads", label: "Leads", align: "right", value: (p) => p.leads ?? 0, render: (p) => p.leads ?? "" },
];

/** One column per stage. Drag a card to move it; on touch screens, open it and change its status. */
function Board({ posts, onOpen, onMove, onAdd }: { posts: PlannedPost[]; onOpen: (p: PlannedPost) => void; onMove: (id: string, s: ContentStage) => void; onAdd: (s: ContentStage) => void }) {
  const [over, setOver] = useState<ContentStage | null>(null);
  const drop = (s: ContentStage) => (e: DragEvent) => { e.preventDefault(); setOver(null); onMove(e.dataTransfer.getData("text/plain"), s); };
  return (
    <div className="grid auto-cols-[minmax(184px,1fr)] grid-flow-col items-start gap-3 overflow-x-auto pb-2">
      {contentStages.map((s) => {
        const cards = posts.filter((p) => stageOf(p) === s.id).sort((a, b) => (a.day || "9999").localeCompare(b.day || "9999"));
        return (
          <section key={s.id} aria-label={s.label} onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }} onDrop={drop(s.id)}
            className={`min-w-0 rounded-[20px] p-2 ${over === s.id ? "ring-2 ring-primary/40" : ""}`} style={{ background: s.tint }}>
            <header className="flex items-center gap-2 px-1 pb-2 pt-0.5">
              <Tag tone={s.tag}>{s.label}</Tag>
              <span className="type-footnote tabular-nums text-muted-foreground">{cards.length}</span>
            </header>
            <ul className="flex flex-col gap-2">
              {cards.map((p) => (
                <li key={p.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.id); e.dataTransfer.effectAllowed = "move"; }}>
                  <button type="button" onClick={() => onOpen(p)} className="w-full cursor-pointer rounded-[12px] bg-surface p-3 text-left shadow-[0_0_0_1px_var(--hairline),0_1px_2px_oklch(0.2_0_0/0.05)] transition-shadow hover:shadow-soft">
                    <span className="type-callout block break-words">{p.title}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Tag><span className="mr-1.5 flex"><Dot color={platformColor[p.platform]} /></span>{p.platform}</Tag>
                      {p.format && <Tag>{p.format}</Tag>}
                    </span>
                    {(p.day || p.goal) && <span className="type-footnote mt-2 block truncate text-muted-foreground">{[p.day ? shortDay(p.day) : "", p.goal].filter(Boolean).join(" · ")}</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => onAdd(s.id)} className="type-subhead mt-2 flex h-10 w-full items-center gap-2 rounded-[12px] px-2 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"><Plus className="h-4 w-4" />New</button>
          </section>
        );
      })}
    </div>
  );
}

/** A month at a time. Phones get the month's dated items as a list. */
function Calendar({ posts, now, onOpen, onAdd }: { posts: PlannedPost[]; now: Date; onOpen: (p: PlannedPost) => void; onAdd: (day: string) => void }) {
  const [at, setAt] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const step = (n: number) => { haptic(); setAt((d) => new Date(d.getFullYear(), d.getMonth() + n, 1)); };
  const lead = (at.getDay() + 6) % 7;
  const length = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => new Date(at.getFullYear(), at.getMonth(), i - lead + 1));
  const today = dayKey(now);
  const month = dayKey(at).slice(0, 7);
  const byTime = (a: PlannedPost, b: PlannedPost) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time);
  const inMonth = posts.filter((p) => p.day.startsWith(month)).sort(byTime);
  const item = (p: PlannedPost, withDay?: boolean) => (
    <button key={p.id} type="button" onClick={() => onOpen(p)} className="type-footnote flex w-full min-w-0 items-center gap-1.5 rounded-[8px] bg-surface px-2 py-1 text-left shadow-[0_0_0_1px_var(--hairline)]">
      <Dot color={platformColor[p.platform]} />
      {withDay && <span className="w-14 shrink-0 text-muted-foreground">{shortDay(p.day)}</span>}
      <span className="min-w-0 truncate">{p.title}</span>
    </button>
  );
  return (
    <div>
      <div className="mb-2 flex items-center gap-1">
        <p className="type-headline flex-1 px-1">{at.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
        <button type="button" aria-label="Previous month" onClick={() => step(-1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-foreground/[0.06]"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => setAt(new Date(now.getFullYear(), now.getMonth(), 1))} className="type-subhead h-10 rounded-full px-3 font-medium hover:bg-foreground/[0.06]">Today</button>
        <button type="button" aria-label="Next month" onClick={() => step(1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-foreground/[0.06]"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="hidden grid-cols-7 overflow-hidden rounded-[16px] border-l border-t border-[var(--hairline)] md:grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="type-footnote border-b border-r border-[var(--hairline)] px-2 py-1.5 text-muted-foreground">{d}</span>)}
        {cells.map((d) => {
          const key = dayKey(d);
          const out = d.getMonth() !== at.getMonth();
          return (
            <div key={key} className={`group flex min-h-[104px] min-w-0 flex-col gap-1 border-b border-r border-[var(--hairline)] p-1.5 ${out ? "bg-foreground/[0.02] text-muted-foreground" : ""}`}>
              <div className="flex items-center justify-between">
                <span className={`type-footnote grid h-6 min-w-6 place-items-center rounded-full tabular-nums ${key === today ? "bg-ink font-semibold text-ink-foreground" : ""}`}>{d.getDate()}</span>
                <button type="button" aria-label={`New content on ${shortDay(key)}`} onClick={() => onAdd(key)} className="grid h-6 w-6 place-items-center rounded-[8px] text-muted-foreground opacity-40 hover:bg-foreground/[0.06] group-hover:opacity-100 focus-visible:opacity-100"><Plus className="h-3.5 w-3.5" /></button>
              </div>
              {posts.filter((p) => p.day === key).sort(byTime).map((p) => item(p))}
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        {inMonth.map((p) => item(p, true))}
        {!inMonth.length && <p className="type-subhead py-8 text-center text-muted-foreground">Nothing dated this month.</p>}
        <button type="button" onClick={() => onAdd(month === today.slice(0, 7) ? today : `${month}-01`)} className="type-subhead flex h-11 items-center justify-center gap-2 text-muted-foreground"><Plus className="h-4 w-4" />New content</button>
      </div>
    </div>
  );
}

/** The item's own page: its properties, then the script or caption. */
function PostPage({ post, onClose, onSave, onDelete }: { post: PlannedPost; onClose: () => void; onSave: (p: PlannedPost) => void; onDelete: (id: string) => void }) {
  const [p, setP] = useState(post);
  const set = <K extends keyof PlannedPost>(k: K, v: PlannedPost[K]) => setP((x) => ({ ...x, [k]: v }));
  const valid = p.title.trim().length >= 3;
  const save = () => { if (valid) onSave({ ...p, title: p.title.trim() }); };
  const link = p.link?.trim() ?? "";
  return (
    <Modal size="lg" label={post.id ? "Content" : "New content"} title={post.id ? "Content" : "New content"} icon={<FileText />} onClose={onClose}
      footer={<PageFooter onDelete={post.id ? () => onDelete(post.id) : undefined} onCancel={onClose} onSave={save} disabled={!valid} />}>
      <input autoFocus={!post.id} value={p.title} maxLength={300} aria-label="Title" onChange={(e) => set("title", e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()}
        placeholder="Untitled idea" className="type-title-2 w-full bg-transparent outline-none placeholder:text-muted-foreground/60" />
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Label label="Status"><Select value={stageOf(p)} onChange={(v) => set("status", v)} items={contentStages} /></Label>
        <Label label="Channel"><Select value={p.platform} onChange={(v) => set("platform", v)} items={platforms} /></Label>
        <Label label="Format"><Select value={p.format ?? "Post"} onChange={(v) => set("format", v)} items={formats} /></Label>
        <Label label="Goal"><Select value={p.goal ?? "Get leads"} onChange={(v) => set("goal", v)} items={contentGoals} /></Label>
        <Label label="Date" hint="Optional"><input type="date" value={p.day} onChange={(e) => set("day", e.target.value)} className={fieldCls} /></Label>
        <Label label="Time"><input type="time" value={p.time} onChange={(e) => set("time", e.target.value || "10:00")} className={fieldCls} /></Label>
      </div>
      <Label label="Script and caption" className="mt-4"><textarea value={p.notes ?? ""} maxLength={3000} rows={7} onChange={(e) => set("notes", e.target.value)} placeholder="Hook, main points, caption, hashtags" className={areaCls} /></Label>
      <Label label="Link" hint="Draft file or the live post" className="mt-4">
        <span className="flex gap-2">
          <input type="url" value={p.link ?? ""} maxLength={500} onChange={(e) => set("link", e.target.value)} placeholder="https://" className={fieldCls} />
          {/^https?:\/\//.test(link) && <a href={link} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] border border-foreground/15"><ExternalLink className="h-4 w-4" /></a>}
        </span>
      </Label>
      {stageOf(p) === "published" && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Label label="Views"><NumberField value={p.views ?? 0} onChange={(v) => set("views", v)} /></Label>
          <Label label="Leads it brought"><NumberField value={p.leads ?? 0} onChange={(v) => set("leads", v)} /></Label>
        </div>
      )}
    </Modal>
  );
}
