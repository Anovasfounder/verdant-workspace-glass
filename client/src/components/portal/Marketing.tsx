import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Check, Copy, Globe, Plus, Send, Share2, Star } from "lucide-react";
import { platformColor, sourceStats, type Platform, type Post } from "@/data/marketing";
import { useWorkspaceData } from "@/data/workspace";
import { CountUp, inr } from "./useCountUp";
import { haptic } from "./Sheet";
import { Chips, GhostBtn, InkBtn, Label, fieldCls } from "./Forms";
import { EventRow, SectionHead, Segmented, Switch, Toast, WeekCalendar, Widget, ease, springy } from "./Widgets";

/* ---------- Public page card ---------- */
function PublicPage({ onToast }: { onToast: (m: string) => void }) {
  const [available, setAvailable] = useState(true);
  const pg = useWorkspaceData().marketing.page;
  const max = Math.max(1, ...pg.viewsTrend);
  const share = async () => {
    haptic();
    const url = `https://${pg.url}`;
    try { if (navigator.share) { await navigator.share({ title: pg.name, url }); return; } } catch { return; }
    navigator.clipboard?.writeText(url).catch(() => {}); onToast("Link copied");
  };
  return (
    <Widget i={1} innerClassName="p-5"
      footer={
        <div className="flex items-center gap-3 px-3 pb-1.5 pt-3">
          <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">Available for new work</p><p className="text-[11.5px] text-muted-foreground">Shows on your page and in your email signature</p></div>
          <Switch on={available} onChange={setAvailable} label="Available for new work" />
        </div>
      }>
      <div className="flex items-start gap-4">
        <motion.div whileHover={{ rotate: -3, scale: 1.04 }} className="cursor-pointer bg-success grid h-16 w-16 shrink-0 place-items-center rounded-[22px] text-[26px] font-semibold text-primary-foreground">{(pg.name[0] ?? "Q").toUpperCase()}</motion.div>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-semibold tracking-[-0.02em]">{pg.name}</p>
          <p className="text-[13px] text-muted-foreground">{pg.tagline}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={String(available)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${available ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${available ? "bg-primary" : "bg-muted-foreground"}`} />{available ? "Taking projects" : "Fully booked"}
              </motion.span>
            </AnimatePresence>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold"><Star className="h-3 w-3 fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" />{pg.rating} · {pg.reviews} reviews</span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">{pg.services.map((s) => <span key={s} className="rounded-full px-3 py-1 text-[12px] shadow-[inset_0_0_0_1px_var(--hairline)]">{s}</span>)}</div>
      <div className="mt-5 flex items-end justify-between gap-4 rounded-[22px] bg-muted/50 p-4">
        <div><p className="display-num text-[34px] leading-none"><CountUp to={pg.views} /></p><p className="text-[12px] text-muted-foreground">page views this week · {pg.enquiries} enquiries</p></div>
        <div className="flex h-14 items-end gap-1">
          {pg.viewsTrend.map((v, i) => <motion.span key={i} className={`w-2.5 rounded-full ${i === pg.viewsTrend.length - 1 ? "bg-primary" : "bg-foreground/15"}`} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ height: `${(v / max) * 100}%`, originY: 1 }} transition={{ delay: 0.3 + i * 0.05, ...springy }} />)}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => { navigator.clipboard?.writeText(`https://${pg.url}`).catch(() => {}); haptic(); onToast("Link copied"); }}
          className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-muted/70 px-4 text-left text-[13px]"><Globe className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{pg.url}</span><Copy className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" /></motion.button>
        <motion.button whileTap={{ scale: 0.92 }} onClick={share} className="flex h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground"><Share2 className="h-4 w-4" />Share</motion.button>
      </div>
    </Widget>
  );
}

/* ---------- Content calendar ---------- */
const TODAY = 1030;
function ContentCalendar({ onToast }: { onToast: (m: string) => void }) {
  const [posts, setPosts] = useState(useWorkspaceData().marketing.posts);
  const [day, setDay] = useState(TODAY);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<Platform>("LinkedIn");
  const marks = Object.fromEntries(Object.entries(posts).filter(([, l]) => l.length).map(([k, l]) => [Number(k), platformColor[l[0]!.platform]]));
  const list = posts[day] ?? [];
  const date = new Date(2026, Math.floor(day / 100), day % 100).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const add = () => {
    if (title.trim().length < 3) return;
    const p: Post = { id: `n${Date.now()}`, platform, title: title.trim(), time: "10:00 AM" };
    setPosts((m) => ({ ...m, [day]: [...(m[day] ?? []), p] }));
    setTitle(""); setAdding(false); haptic(14); onToast(`Scheduled for ${date.split(",")[0]}`);
  };
  return (
    <Widget i={2} innerClassName="p-5">
      <p className="text-[24px] font-semibold tracking-[-0.02em]">Good morning!</p>
      <p className="text-[15px] text-muted-foreground">{date}</p>
      <div className="widget mt-4 p-1.5"><div className="widget-inner rounded-[22px] p-3">
        <WeekCalendar start={new Date(2026, 10, 30)} today={TODAY} marks={marks} picked={day} onPick={(d) => { haptic(); setDay(d); setAdding(false); }} />
      </div></div>
      <AnimatePresence mode="wait">
        <motion.div key={day} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="mt-3 flex flex-col gap-2">
          {list.map((p) => <EventRow key={p.id} color={platformColor[p.platform]} title={p.title} sub={`${p.platform} · ${p.time}`} />)}
          {!list.length && !adding && <p className="py-2 text-center text-[12.5px] text-muted-foreground">Nothing planned. A short post keeps leads coming.</p>}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence initial={false} mode="wait">
        {adding ? (
          <motion.div key="f" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 space-y-4 px-px pb-px">
              <Label group label="Where"><Chips items={(Object.keys(platformColor) as Platform[]).map((pl) => ({ id: pl, label: <><span className="h-2 w-2 rounded-full" style={{ background: platformColor[pl] }} />{pl}</> }))} value={platform} onChange={setPlatform} /></Label>
              <Label label="What will you post?"><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Before/after of the Asha Foods site" className={fieldCls} /></Label>
              <div className="flex gap-2"><GhostBtn onClick={() => setAdding(false)}>Cancel</GhostBtn><span className="flex-1" /><InkBtn onClick={add} disabled={title.trim().length < 3}><Check className="h-4 w-4" strokeWidth={3} /> Schedule</InkBtn></div>
            </div>
          </motion.div>
        ) : (
          <motion.button key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} whileTap={{ scale: 0.97 }} onClick={() => setAdding(true)} className="gloss-btn mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium"><Plus className="h-4 w-4" />Plan a post for this day</motion.button>
        )}
      </AnimatePresence>
    </Widget>
  );
}

/* ---------- Lead sources ---------- */
function Sources() {
  const leads = useWorkspaceData().leads;
  const stats = useMemo(() => sourceStats(leads), [leads]);
  const [sel, setSel] = useState(stats[0]?.source);
  const max = Math.max(1, ...stats.map((s) => s.value));
  const s = stats.find((x) => x.source === sel);
  if (!s) return (
    <Widget i={3} innerClassName="p-5">
      <p className="text-[15px] font-semibold">Where clients find you</p>
      <p className="mt-3 text-[13px] text-muted-foreground">Once you add leads, you'll see which sources bring the most work.</p>
    </Widget>
  );
  return (
    <Widget i={3} innerClassName="p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">Where clients find you</p><p className="text-[12px] text-muted-foreground">Tap a source</p></div>
      <ul className="mt-4 flex flex-col gap-2.5">
        {stats.map((x, i) => (
          <li key={x.source}>
            <button onClick={() => { haptic(); setSel(x.source); }} className="flex w-full items-center gap-3 text-left">
              <span className={`w-20 shrink-0 text-[13px] ${sel === x.source ? "font-semibold" : "text-muted-foreground"}`}>{x.source}</span>
              <span className="relative h-8 flex-1 overflow-hidden rounded-[10px] bg-muted/60">
                <motion.span className={`absolute inset-y-0 left-0 rounded-[10px] ${sel === x.source ? "bg-success" : "bg-foreground/15"}`} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${Math.max(12, (x.value / max) * 100)}%`, originX: 0 }} transition={{ delay: 0.2 + i * 0.06, duration: 0.8, ease }} />
                <span className={`absolute inset-y-0 left-3 flex items-center text-[12px] font-semibold ${sel === x.source ? "text-primary-foreground" : ""}`}>₹{inr(x.value)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <AnimatePresence mode="wait">
        <motion.p key={sel} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-[18px] bg-muted/50 px-4 py-3 text-[13px] leading-snug">
          <b className="font-semibold">{s.source}</b> brought {s.leads} lead{s.leads === 1 ? "" : "s"} worth ₹{inr(s.value)}{s.won ? `, and ${s.won} became a client` : ""}.
          {s.won ? " Post there more often." : " Follow up faster to turn these into clients."}
        </motion.p>
      </AnimatePresence>
    </Widget>
  );
}

/* ---------- Reviews ---------- */
function Reviews({ onToast }: { onToast: (m: string) => void }) {
  const [asked, setAsked] = useState<string[]>([]);
  const { testimonials, reviewAsks } = useWorkspaceData().marketing;
  return (
    <Widget i={4} innerClassName="p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">Reviews</p><p className="text-[12px] text-muted-foreground">Happy clients bring new ones</p></div>
      <div className="-mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {testimonials.map((t) => (
          <motion.figure key={t.id} whileHover={{ y: -3 }} className="cursor-pointer w-[250px] shrink-0 snap-start rounded-[22px] bg-muted/50 p-4">
            <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < t.rating ? "fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" : "text-muted-foreground/40"}`} />)}</div>
            <blockquote className="mt-2 text-[13px] leading-snug">“{t.quote}”</blockquote>
            <figcaption className="mt-2 text-[11.5px] text-muted-foreground">{t.name} · {t.company}</figcaption>
          </motion.figure>
        ))}
      </div>
      {!testimonials.length && <p className="text-[13px] text-muted-foreground">No reviews yet. Ask a happy client when a project wraps up.</p>}
      {reviewAsks.length > 0 && <p className="mb-1 mt-4 text-[12px] font-medium text-muted-foreground">Good moments to ask</p>}
      <ul>
        {reviewAsks.map((a) => {
          const done = asked.includes(a.id);
          return (
            <li key={a.id} className="flex items-center gap-3 border-b border-border/60 py-2.5 last:border-0">
              <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold">{a.name.split(" ").map((w) => w[0]).join("")}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-medium">{a.company}</p><p className="truncate text-[11.5px] text-muted-foreground">{a.reason}</p></div>
              <motion.button whileTap={{ scale: 0.9 }} disabled={done} onClick={() => { haptic(14); setAsked((l) => [...l, a.id]); onToast(`Review request sent to ${a.name.split(" ")[0]}`); }}
                className={`relative flex h-9 items-center gap-1.5 overflow-hidden rounded-full px-3.5 text-[12.5px] font-medium ${done ? "bg-accent text-accent-foreground" : "bg-ink text-ink-foreground"}`}>
                <AnimatePresence mode="wait" initial={false}>
                  {done ? <motion.span key="d" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex items-center gap-1"><Check className="h-3.5 w-3.5" strokeWidth={3} />Asked</motion.span>
                    : <motion.span key="a" exit={{ x: 30, y: -20, opacity: 0, rotate: -20 }} transition={{ duration: 0.35 }} className="flex items-center gap-1.5"><Send className="h-3.5 w-3.5" />Ask</motion.span>}
                </AnimatePresence>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </Widget>
  );
}

/* ---------- Referrals ---------- */
function Referral({ onToast }: { onToast: (m: string) => void }) {
  const pg = useWorkspaceData().marketing.page;
  const [on, setOn] = useState(true);
  const [reward, setReward] = useState(1000);
  const msg = `Hi! If you know someone who needs a website or online store, send them to ${pg.url}. They get ₹${inr(reward)} off and you get ₹${inr(reward)} too 🙏`;
  return (
    <Widget i={5} innerClassName="p-5">
      <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">Referral reward</p><p className="text-[12px] text-muted-foreground">Turn happy clients into your sales team</p></div><Switch on={on} onChange={setOn} label="Referral reward" /></div>
      <motion.div animate={{ opacity: on ? 1 : 0.4 }} className={on ? "" : "pointer-events-none"}>
        <Segmented id="ref-reward" fill className="mt-4" value={reward} onChange={setReward} items={[500, 1000, 2000].map((r) => ({ id: r, label: `₹${inr(r)}` }))} />
        <motion.p key={reward} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="mt-3 rounded-[20px] rounded-bl-md bg-[oklch(0.62_0.13_150/0.1)] px-4 py-3 text-[13px] leading-snug">{msg}</motion.p>
        <motion.button whileTap={{ scale: 0.96 }} onClick={() => { navigator.clipboard?.writeText(msg).catch(() => {}); haptic(); onToast("Message copied · paste it on WhatsApp"); }}
          className="gloss-btn mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium"><Copy className="h-4 w-4" />Copy message</motion.button>
      </motion.div>
    </Widget>
  );
}

export function MarketingPage() {
  const pg = useWorkspaceData().marketing.page;
  const [toast, setToast] = useState<string | null>(null);
  return (
    <>
      <SectionHead eyebrow="Get your next client" title="Marketing" sub={pg.url ? `${pg.views} ${pg.views === 1 ? "person" : "people"} saw your page this week · ${pg.enquiries} asked about work` : "Set up your page, posts and reviews to bring in your next client."} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2"><PublicPage onToast={setToast} /><Sources /></div>
          <Reviews onToast={setToast} />
        </div>
        <div className="flex min-w-0 flex-col gap-5"><ContentCalendar onToast={setToast} /><Referral onToast={setToast} /></div>
      </div>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
