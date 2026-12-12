import { AnimatePresence, motion } from "framer-motion";
import { tabSwap } from "./reveal";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Check, Copy, ExternalLink, Eye, EyeOff, Globe, Pencil, Plus, Send, Share2, Star, X } from "lucide-react";
import { platformColor, sourceStats, type Platform, type Post } from "@/data/marketing";
import { useWorkspaceData } from "@/data/workspace";
import { dayKey, emptyPage, slugRe, stripKey, toSlug, weekStart, type PageSettings, type PlannedPost } from "@/data/marketing";
import { claimPageAction, createReviewAskAction, pageStatsAction } from "@/app/actions/marketing";
import type { PageStats } from "@/server/marketing";
import { usesServerData } from "@/lib/store";
import { clientsStore, marketingStore, reviewsStore, useSession } from "@/lib/session";
import { usePipeline } from "@/lib/pipeline-store";
import { CountUp, inr } from "./useCountUp";
import { haptic } from "./Sheet";
import { Chips, GhostBtn, InkBtn, Label, fieldCls } from "./Forms";
import { EventRow, SectionHead, Segmented, Switch, Toast, WeekCalendar, Widget, ease, springy } from "./Widgets";

/* ---------- Public page card ---------- */
function SamplePage({ onToast }: { onToast: (m: string) => void }) {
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
function SampleCalendar({ onToast }: { onToast: (m: string) => void }) {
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
        <motion.div key={day} {...tabSwap} className="mt-3 flex flex-col gap-2">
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
  const sample = useWorkspaceData().leads;
  const own = usePipeline().leads;
  const leads = useIsDemo() ? sample : own;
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
function SampleReviews({ onToast }: { onToast: (m: string) => void }) {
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
  const demo = useIsDemo();
  const studio = useSession()?.workspace ?? "";
  const saved = marketingStore.use();
  const st = usePageStats();
  const link = !demo && st?.slug && saved.page?.published ? `${pageUrl(st.slug)}?ref=1` : "";
  const [sampleOn, setSampleOn] = useState(true);
  const [sampleReward, setSampleReward] = useState(1000);
  const on = demo ? sampleOn : saved.referral.on;
  const reward = demo ? sampleReward : saved.referral.reward;
  const setOn = (v: boolean) => (demo ? setSampleOn(v) : marketingStore.set((m) => ({ ...m, referral: { ...m.referral, on: v } })));
  const setReward = (v: number) => (demo ? setSampleReward(v) : marketingStore.set((m) => ({ ...m, referral: { ...m.referral, reward: v } })));
  const msg = demo
    ? `Hi! If you know someone who needs a website or online store, send them to ${pg.url}. They get ₹${inr(reward)} off and you get ₹${inr(reward)} too 🙏`
    : `Hi! If you know someone who could use help like the work we did together, send them my way${link ? `: ${link}` : ""}. They get ₹${inr(reward)} off their first project and you get ₹${inr(reward)} too 🙏${studio ? ` · ${studio}` : ""}`;
  return (
    <Widget i={5} innerClassName="p-5">
      <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">Referral reward</p><p className="text-[12px] text-muted-foreground">Turn happy clients into your sales team</p></div><Switch on={on} onChange={setOn} label="Referral reward" /></div>
      <motion.div animate={{ opacity: on ? 1 : 0.4 }} className={on ? "" : "pointer-events-none"}>
        <Segmented id="ref-reward" fill className="mt-4" value={reward} onChange={setReward} items={[500, 1000, 2000].map((r) => ({ id: r, label: `₹${inr(r)}` }))} />
        <motion.p key={reward} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="mt-3 rounded-[20px] rounded-bl-md bg-[oklch(0.62_0.13_150/0.1)] px-4 py-3 text-[13px] leading-snug">{msg}</motion.p>
        <motion.button whileTap={{ scale: 0.96 }} onClick={() => { navigator.clipboard?.writeText(msg).catch(() => {}); haptic(); onToast("Message copied · paste it on WhatsApp"); }}
          className="gloss-btn mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium"><Copy className="h-4 w-4" />Copy message</motion.button>
        {!demo && <p className="mt-2 text-center text-[11.5px] text-muted-foreground">{link ? "Friends who use the link see the offer on your page, and their enquiry lands in Leads as a referral." : "Publish your page above to add a link friends can use."}</p>}
      </motion.div>
    </Widget>
  );
}

/** /demo shows the sample studio's marketing; a real account shows its own, saved with the workspace. */
function useIsDemo() {
  return !!useWorkspaceData().marketing.page.url;
}
function PublicPage(props: { onToast: (m: string) => void }) { return useIsDemo() ? <SamplePage {...props} /> : <LivePage {...props} />; }
function ContentCalendar(props: { onToast: (m: string) => void }) { return useIsDemo() ? <SampleCalendar {...props} /> : <LiveCalendar {...props} />; }
function Reviews(props: { onToast: (m: string) => void }) { return useIsDemo() ? <SampleReviews {...props} /> : <LiveReviews {...props} />; }

export function MarketingPage() {
  const pg = useWorkspaceData().marketing.page;
  const [toast, setToast] = useState<string | null>(null);
  const demo = useIsDemo();
  const posts = marketingStore.use().posts;
  const today = dayKey(new Date());
  const upcoming = posts.filter((p) => p.day >= today).length;
  return (
    <>
      <SectionHead eyebrow="Get your next client" title="Marketing" sub={demo ? `${pg.views} ${pg.views === 1 ? "person" : "people"} saw your page this week · ${pg.enquiries} asked about work` : upcoming ? `${upcoming} post${upcoming === 1 ? "" : "s"} planned · see where your leads come from` : "Plan posts, ask happy clients for reviews and see where your leads come from."} />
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

/* ---------- a real account: its own public page, posts, reviews and referrals ---------- */

/** The page link and last 7 days of views, fetched once and shared by the page card and referrals. */
let stats: PageStats | null = null;
let statsLoading = false;
const statsSubs = new Set<() => void>();
function setStats(next: PageStats) { stats = next; statsSubs.forEach((f) => f()); }
function loadStats() {
  if (statsLoading) return;
  statsLoading = true;
  void pageStatsAction().then((r) => { statsLoading = false; if (r.ok) setStats(r.data); });
}
function usePageStats() {
  const live = usesServerData();
  const s = useSyncExternalStore((f) => { statsSubs.add(f); return () => { statsSubs.delete(f); }; }, () => stats, () => null);
  useEffect(() => { if (live && !stats) loadStats(); }, [live]);
  return s;
}
const pageUrl = (slug: string) => `${typeof window === "undefined" ? "" : window.location.origin}/p/${slug}`;
const shortUrl = (slug: string) => `${typeof window === "undefined" ? "" : window.location.host}/p/${slug}`;

function LivePage({ onToast }: { onToast: (m: string) => void }) {
  const studio = useSession()?.workspace || "Your studio";
  const m = marketingStore.use();
  const page = m.page ?? emptyPage;
  const live = usesServerData();
  const st = usePageStats();
  const leads = usePipeline().leads;
  const [editing, setEditing] = useState(false);
  const slug = st?.slug ?? null;
  const week = Date.now() - 7 * 864e5;
  const enquiries = leads.filter((l) => l.id.startsWith("web-") && Date.parse(l.addedAt ?? "") > week).length;
  const views = st?.views ?? [];
  const total = views.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...views);
  const setPage = (patch: Partial<PageSettings>) => marketingStore.set((s) => ({ ...s, page: { ...(s.page ?? emptyPage), ...patch } }));
  const share = async () => {
    if (!slug) return;
    haptic();
    try { if (navigator.share) { await navigator.share({ title: studio, url: pageUrl(slug) }); return; } } catch { return; }
    navigator.clipboard?.writeText(pageUrl(slug)).catch(() => {}); onToast("Link copied");
  };
  const ready = !!slug && !editing;
  return (
    <Widget i={1} innerClassName="p-5"
      footer={
        <div className="flex items-center gap-3 px-3 pb-1.5 pt-3">
          <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">Available for new work</p><p className="text-[11.5px] text-muted-foreground">{slug && page.published ? "Shows on your public page" : "Lets your team know whether to chase new leads"}</p></div>
          <Switch on={m.available} onChange={(v) => marketingStore.set((s) => ({ ...s, available: v }))} label="Available for new work" />
        </div>
      }>
      <div className="flex items-start gap-4">
        <div className="bg-success grid h-14 w-14 shrink-0 place-items-center rounded-[20px] text-[22px] font-semibold text-primary-foreground">{(studio[0] ?? "Q").toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-semibold tracking-[-0.02em]">{studio}</p>
          {page.tagline && <p className="truncate text-[13px] text-muted-foreground">{page.tagline}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${m.available ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${m.available ? "bg-primary" : "bg-muted-foreground"}`} />{m.available ? "Taking projects" : "Fully booked"}
            </span>
            {slug && <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{page.published ? "Page is live" : "Page is off"}</span>}
          </div>
        </div>
      </div>
      {!live ? (
        <p className="mt-4 rounded-[18px] bg-muted/50 px-4 py-3 text-[13px] text-muted-foreground">Your public page needs the database to be connected.</p>
      ) : !st ? (
        <p className="mt-4 text-[13px] text-muted-foreground">Loading your page…</p>
      ) : ready ? (
        <>
          {page.services.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{page.services.map((x) => <span key={x} className="rounded-full px-3 py-1 text-[12px] shadow-[inset_0_0_0_1px_var(--hairline)]">{x}</span>)}</div>}
          <div className="mt-4 flex items-end justify-between gap-4 rounded-[22px] bg-muted/50 p-4">
            <div><p className="display-num text-[34px] leading-none">{total}</p><p className="text-[12px] text-muted-foreground">page view{total === 1 ? "" : "s"} this week · {enquiries} enquir{enquiries === 1 ? "y" : "ies"}</p></div>
            <div className="flex h-14 items-end gap-1">
              {views.map((v, i) => <span key={i} className={`w-2.5 rounded-full ${i === views.length - 1 ? "bg-primary" : "bg-foreground/15"}`} style={{ height: `${Math.max(8, (v / max) * 100)}%` }} />)}
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { navigator.clipboard?.writeText(pageUrl(slug)).catch(() => {}); haptic(); onToast("Link copied"); }}
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-muted/70 px-4 text-left text-[13px]"><Globe className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{shortUrl(slug)}</span><Copy className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" /></button>
            <a href={`/p/${slug}?preview=1`} target="_blank" rel="noopener" aria-label="Open your page" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted/70"><ExternalLink className="h-4 w-4" /></a>
            <button type="button" onClick={share} className="flex h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground"><Share2 className="h-4 w-4" />Share</button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="min-w-0 flex-1"><p className="text-[13.5px] font-medium">Show the page</p><p className="text-[11.5px] text-muted-foreground">{page.published ? "Anyone with the link can see it and send an enquiry" : "Visitors see that the page isn't available"}</p></div>
            <Switch on={page.published} onChange={(v) => setPage({ published: v })} label="Show the page" />
          </div>
          <button type="button" onClick={() => setEditing(true)} className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium text-muted-foreground hover:bg-muted"><Pencil className="h-3.5 w-3.5" />Edit page</button>
        </>
      ) : (
        <PageForm studio={studio} page={page} slug={slug} onCancel={slug ? () => setEditing(false) : undefined}
          onSaved={(next, claimed) => { marketingStore.set((s) => ({ ...s, page: next })); setStats({ ...st, slug: claimed }); setEditing(false); onToast(slug ? "Page updated" : "Your page is live"); }} />
      )}
    </Widget>
  );
}

function PageForm({ studio, page, slug, onSaved, onCancel }: { studio: string; page: PageSettings; slug: string | null; onSaved: (p: PageSettings, slug: string) => void; onCancel?: (() => void) | undefined }) {
  const [link, setLink] = useState(slug ?? (toSlug(studio).length >= 3 ? toSlug(studio) : ""));
  const [tagline, setTagline] = useState(page.tagline);
  const [city, setCity] = useState(page.city);
  const [services, setServices] = useState(page.services.join(", "));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = slugRe.test(link);
  const save = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null);
    const r = link === slug ? { ok: true as const } : await claimPageAction(link);
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    haptic(14);
    const list = [...new Set(services.split(",").map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);
    onSaved({ slug: link, tagline: tagline.trim().slice(0, 160), city: city.trim().slice(0, 80), services: list, published: slug ? page.published : true }, link);
  };
  return (
    <div className="mt-4 space-y-4 px-px pb-px">
      {!slug && <p className="text-[13px] leading-snug text-muted-foreground">Make a page people can visit to see what you do, read your reviews and send you an enquiry. Enquiries land in Leads.</p>}
      <Label label="Your link" hint={link ? `/p/${link}` : undefined} error={error ?? (link && !valid ? "Use 3 to 40 lowercase letters, numbers or dashes." : null)}>
        <input value={link} maxLength={40} onChange={(e) => { setLink(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); setError(null); }} placeholder="your-studio" className={fieldCls} />
      </Label>
      <Label label="One line about what you do"><input value={tagline} maxLength={160} onChange={(e) => setTagline(e.target.value)} placeholder="Websites and online stores for small businesses" className={fieldCls} /></Label>
      <Label label="Services" hint="Separate with commas"><input value={services} maxLength={500} onChange={(e) => setServices(e.target.value)} placeholder="Websites, Branding, SEO" className={fieldCls} /></Label>
      <Label label="City" hint="Optional"><input value={city} maxLength={80} onChange={(e) => setCity(e.target.value)} placeholder="Pune" className={fieldCls} /></Label>
      <div className="flex gap-2">{onCancel && <GhostBtn onClick={onCancel}>Cancel</GhostBtn>}<span className="flex-1" /><InkBtn onClick={save} disabled={!valid || busy}><Check className="h-4 w-4" strokeWidth={3} />{busy ? "Saving…" : slug ? "Save" : "Publish page"}</InkBtn></div>
    </div>
  );
}

const greeting = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
const showTime = (t: string) => { const [h = 0, m = 0] = t.split(":").map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); };

function LiveCalendar({ onToast }: { onToast: (m: string) => void }) {
  const { posts } = marketingStore.use();
  const [now] = useState(() => new Date());
  const start = weekStart(now);
  // The strip's 14 days, keyed the way WeekCalendar keys them, mapped to real dates.
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)), [start.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const iso = useMemo(() => new Map(days.map((d) => [stripKey(d), dayKey(d)])), [days]);
  const [day, setDay] = useState(stripKey(now));
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("10:00");
  const [platform, setPlatform] = useState<Platform>("LinkedIn");
  const picked = iso.get(day) ?? dayKey(now);
  const marks = Object.fromEntries([...iso].flatMap(([k, d]) => { const first = posts.find((p) => p.day === d); return first ? [[k, platformColor[first.platform]]] : []; }));
  const list = posts.filter((p) => p.day === picked).sort((a, b) => a.time.localeCompare(b.time));
  const label = new Date(`${picked}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const past = picked < dayKey(now);
  const add = () => {
    if (title.trim().length < 3) return;
    const p: PlannedPost = { id: `post-${Date.now().toString(36)}`, platform, title: title.trim(), day: picked, time };
    marketingStore.set((m) => ({ ...m, posts: [...m.posts, p] }));
    setTitle(""); setAdding(false); haptic(14); onToast(`Planned for ${label.split(",")[0]}`);
  };
  const remove = (id: string) => marketingStore.set((m) => ({ ...m, posts: m.posts.filter((p) => p.id !== id) }));
  return (
    <Widget i={2} innerClassName="p-5">
      <p className="text-[24px] font-semibold tracking-[-0.02em]">{greeting(now.getHours())}</p>
      <p className="text-[15px] text-muted-foreground">{label}</p>
      <div className="widget mt-4 p-1.5"><div className="widget-inner rounded-[22px] p-3">
        <WeekCalendar start={start} today={stripKey(now)} marks={marks} picked={day} onPick={(d) => { haptic(); setDay(d); setAdding(false); }} />
      </div></div>
      <div className="mt-3 flex flex-col gap-2">
        {list.map((p) => <EventRow key={p.id} color={platformColor[p.platform]} title={p.title} sub={`${p.platform} · ${showTime(p.time)}`}
          right={<button type="button" aria-label="Remove post" onClick={() => remove(p.id)} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"><X className="h-3.5 w-3.5" /></button>} />)}
        {!list.length && !adding && <p className="py-2 text-center text-[12.5px] text-muted-foreground">{past ? "Nothing was planned for this day." : "Nothing planned. A short post keeps leads coming."}</p>}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {adding ? (
          <motion.div key="f" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 space-y-4 px-px pb-px">
              <Label group label="Where"><Chips items={(Object.keys(platformColor) as Platform[]).map((pl) => ({ id: pl, label: <><span className="h-2 w-2 rounded-full" style={{ background: platformColor[pl] }} />{pl}</> }))} value={platform} onChange={setPlatform} /></Label>
              <Label label="What will you post?"><input autoFocus value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Before and after of a recent project" className={fieldCls} /></Label>
              <Label label="Time"><input type="time" value={time} onChange={(e) => setTime(e.target.value || "10:00")} className={fieldCls} /></Label>
              <div className="flex gap-2"><GhostBtn onClick={() => setAdding(false)}>Cancel</GhostBtn><span className="flex-1" /><InkBtn onClick={add} disabled={title.trim().length < 3}><Check className="h-4 w-4" strokeWidth={3} /> Plan it</InkBtn></div>
            </div>
          </motion.div>
        ) : !past && (
          <motion.button key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} whileTap={{ scale: 0.97 }} onClick={() => setAdding(true)} className="gloss-btn mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium"><Plus className="h-4 w-4" />Plan a post for this day</motion.button>
        )}
      </AnimatePresence>
    </Widget>
  );
}

function LiveReviews({ onToast }: { onToast: (m: string) => void }) {
  const studio = useSession()?.workspace || "us";
  const clients = clientsStore.use();
  const { docs } = usePipeline();
  const m = marketingStore.use();
  const reviews = reviewsStore.use();
  const live = usesServerData();
  const [busy, setBusy] = useState<string | null>(null);
  const hidden = m.hidden ?? [];
  const reviewed = new Set(reviews.map((r) => r.clientId));
  // Good moments to ask: a paid invoice or a signed contract, from clients who haven't written one yet.
  const moments = useMemo(() => {
    const out: { id: string; name: string; company: string; reason: string; phone: string; email: string }[] = [];
    for (const c of clients) {
      if (reviewed.has(c.id)) continue;
      const mine = docs.filter((d) => d.clientId === c.id || d.client.trim().toLowerCase() === c.company.trim().toLowerCase());
      const paid = mine.find((d) => d.kind === "invoice" && d.stage === "paid");
      const signed = mine.find((d) => (d.kind === "contract" || d.kind === "proposal") && d.stage === "signed");
      const reason = paid ? `Paid ${paid.number}` : signed ? `Signed the ${signed.kind}` : "";
      if (reason) out.push({ id: c.id, name: c.name, company: c.company || c.name, reason, phone: c.phone, email: c.email });
    }
    return out;
  }, [clients, docs, reviews]); // eslint-disable-line react-hooks/exhaustive-deps
  const ask = async (a: (typeof moments)[number]) => {
    if (!live) { onToast("Review links need the database to be connected"); return; }
    // Open the tab now, while the tap still counts as a user action; fill in the link once it's made.
    const digits = a.phone.replace(/\D/g, "");
    const tab = digits.length >= 10 ? window.open("about:blank", "_blank") : null;
    setBusy(a.id);
    const r = await createReviewAskAction(a.id);
    setBusy(null);
    if (!r.ok) { tab?.close(); onToast(r.message); return; }
    const first = a.name.split(" ")[0] || a.name;
    const link = `${window.location.origin}/r/${r.data}`;
    const text = `Hi ${first}, it was great working with you. Would you write two or three lines about working with ${studio}? It takes a minute: ${link} Thank you!`;
    if (tab) tab.location.href = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
    else if (a.email) window.location.href = `mailto:${a.email}?subject=${encodeURIComponent(`A quick favour from ${studio}`)}&body=${encodeURIComponent(text)}`;
    else { navigator.clipboard?.writeText(text).catch(() => {}); onToast("Message with review link copied"); }
    haptic(14);
    marketingStore.set((s) => ({ ...s, asked: [...new Set([...s.asked, a.id])] }));
  };
  const toggle = (id: string) => marketingStore.set((s) => {
    const h = s.hidden ?? [];
    return { ...s, hidden: h.includes(id) ? h.filter((x) => x !== id) : [...h, id] };
  });
  return (
    <Widget i={4} innerClassName="p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">Reviews</p><p className="text-[12px] text-muted-foreground">{reviews.length ? `${reviews.length} from clients` : "Happy clients bring new ones"}</p></div>
      {reviews.length > 0 && (
        <div className="-mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {reviews.map((t) => {
            const off = hidden.includes(t.id);
            return (
              <figure key={t.id} className={`w-[250px] shrink-0 snap-start rounded-[22px] bg-muted/50 p-4 ${off ? "opacity-55" : ""}`}>
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < t.rating ? "fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" : "text-muted-foreground/40"}`} />)}</div>
                  <button type="button" onClick={() => toggle(t.id)} aria-label={off ? "Show on your page" : "Hide from your page"} title={off ? "Hidden from your page" : "Shown on your page"} className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-muted">{off ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
                </div>
                <blockquote className="mt-2 text-[13px] leading-snug">“{t.quote}”</blockquote>
                <figcaption className="mt-2 text-[11.5px] text-muted-foreground">{t.name} · {t.company}{off ? " · hidden" : ""}</figcaption>
              </figure>
            );
          })}
        </div>
      )}
      {moments.length ? (
        <>
          <p className="mb-1 mt-4 text-[12px] font-medium text-muted-foreground">Good moments to ask</p>
          <ul>
            {moments.map((a) => {
              const done = m.asked.includes(a.id);
              return (
                <li key={a.id} className="flex items-center gap-3 border-b border-border/60 py-2.5 last:border-0">
                  <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold">{a.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-medium">{a.company}</p><p className="truncate text-[11.5px] text-muted-foreground">{done ? "Asked · waiting for their review" : a.reason}</p></div>
                  <button type="button" disabled={busy === a.id} onClick={() => void ask(a)} className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium disabled:opacity-50 ${done ? "bg-muted text-muted-foreground" : "bg-ink text-ink-foreground"}`}>
                    {done ? <><Check className="h-3.5 w-3.5" strokeWidth={3} />Ask again</> : <><Send className="h-3.5 w-3.5" />Ask</>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : !reviews.length && <p className="mt-3 text-[13px] text-muted-foreground">When a client pays an invoice or signs a contract, they show up here as a good moment to ask for a review. Their review link lets them rate you and write a few lines.</p>}
    </Widget>
  );
}
