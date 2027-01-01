import { DocButton } from "./DocButton";
import { PeelFilm } from "./PeelFilm";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { setSound, soundOn } from "@/lib/chime";
import { useReduceMotionSetting } from "@/lib/motion-pref";
import { ArrowLeftRight, Asterisk, Briefcase, Check, Compass, FolderKanban, Languages, CloudUpload, Eye, FileSignature, FileText, IndianRupee, LayoutGrid, LogOut, MessageCircle, PenLine, Plus, Receipt, Search, Settings, Sparkles, User, UserPlus, Wand2, Volume2, VolumeX, Bell } from "lucide-react";
import { useUnseenUpdate } from "@/lib/updates-seen";
import type { Activity, ActivityIcon, ActivityThumb, SearchItem, SearchKind } from "@/data/activity";
import { searchItems } from "@/data/activity";
import { Pop } from "./Pop";
import { haptic, useSheet } from "./Sheet";
import { intent } from "./Forms";
import { AccountSwitcher, useAccess } from "./Workspace";
import { useSignedInMember } from "@/lib/session";
import { signOut } from "@/app/auth/actions";
import { MyAvatar } from "@/components/avatar/MyAvatar";
import { useAvatarContext, useEngineMood } from "@/components/avatar/engine";
import { moodCaption } from "@/data/avatars";
import { setLeeLang, useLeeLang, useProfile } from "@/lib/profile";
import { LEE_LANG, LEE_LANGS } from "@/data/lee-languages";
import { LangScene } from "./LangScene";
import "./lang-scene.css";
import { usePlanLabel } from "@/lib/plan-badge";
import { useTourHere } from "./Tour";

const actIcon: Record<ActivityIcon, typeof Eye> = { upload: CloudUpload, sign: FileSignature, paid: IndianRupee, view: Eye, lead: UserPlus, message: MessageCircle, revision: PenLine };

/** Little paper / photo previews shown on the right of activity rows. */
export function Thumb({ kind }: { kind: ActivityThumb }) {
  if (kind === "photos") return (
    <span className="relative block h-11 w-12 shrink-0">
      <span className="absolute inset-x-1 top-1 h-9 rotate-[8deg] rounded-[7px] bg-[linear-gradient(135deg,oklch(0.7_0.08_200),oklch(0.55_0.08_220))] shadow-soft" />
      <span className="absolute inset-x-0 top-0 h-9 -rotate-[4deg] rounded-[7px] border-2 border-white bg-[linear-gradient(160deg,oklch(0.86_0.1_150),oklch(0.62_0.13_152)_60%,oklch(0.45_0.06_160))] shadow-soft" />
    </span>
  );
  if (kind === "chat") return (
    <span className="paper-thumb flex h-11 w-9 shrink-0 flex-col justify-center gap-1 rounded-[6px] p-1.5">
      <span className="h-1.5 w-4 rounded-full bg-muted-foreground/30" /><span className="ml-auto h-1.5 w-4 rounded-full bg-primary/60" /><span className="h-1.5 w-3 rounded-full bg-muted-foreground/30" />
    </span>
  );
  if (kind === "lead") return (
    <span className="paper-thumb grid h-11 w-9 shrink-0 place-items-center rounded-[6px]"><span className="bg-success grid h-5 w-5 place-items-center rounded-full text-[9px] font-bold text-primary-foreground">R</span></span>
  );
  return (
    <span className={`paper-thumb relative flex h-11 w-9 shrink-0 flex-col gap-[3px] rounded-[4px] p-1.5 ${kind === "receipt" ? "receipt-edge pb-2" : ""}`}>
      <span className="ml-auto h-[2px] w-3 rounded-full bg-muted-foreground/40" />
      {[90, 100, 80, 100].map((w, i) => <span key={i} className="h-[2px] rounded-full bg-muted-foreground/25" style={{ width: `${w}%` }} />)}
      {kind === "signed" && <svg viewBox="0 0 24 10" className="absolute bottom-1 right-1 h-2.5 w-5 text-[oklch(0.55_0.18_255)]"><path d="M1 7c3-6 4 4 7-1s3 3 6 0 4-3 9 1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>}
      {kind === "receipt" && <span className="mt-auto h-[3px] w-2/3 rounded-full bg-primary/50" />}
    </span>
  );
}

/** Notification sound on/off (saved on this device). Reduce motion mutes it (Settings → Accessibility). */
function SoundToggle() {
  const [pref, setOn] = useState(true);
  const quiet = useReduceMotionSetting();
  useEffect(() => setOn(soundOn()), []);
  const on = pref && !quiet;
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button type="button" aria-pressed={on} disabled={quiet} aria-label={quiet ? "Sound is off while Reduce motion is on" : on ? "Turn notification sound off" : "Turn notification sound on"} title={quiet ? "Off while Reduce motion is on" : on ? "Sound on" : "Sound off"}
      onClick={() => { setSound(!pref); setOn(!pref); }}
      className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:pointer-events-none disabled:opacity-60">
      <Icon className="h-3.5 w-3.5" />{on ? "Sound on" : "Sound off"}
    </button>
  );
}

function LatestPanel({ items, account, onPick, read, audience }: { items: Activity[]; account: string; onPick: (a: Activity) => void; read: boolean; audience: "studio" | "client" }) {
  return (
    <div>
      <div className="flex items-center gap-2.5 px-3 pb-2.5 pt-1.5 text-muted-foreground">
        {audience === "client" ? <Bell className="h-5 w-5" /> : <CloudUpload className="h-5 w-5" />}
        <span className="truncate text-[14px] font-medium">{account}</span>
      </div>
      <div className="widget-inner px-3 pb-1">
        <div className="flex items-center justify-between border-b border-border/70 px-1 py-1.5">
          <p className="text-[13px] text-muted-foreground">Latest</p>
          <SoundToggle />
        </div>
        {!items.length && <p className="px-1 py-8 text-center text-[13px] text-muted-foreground">{audience === "client"
          ? "Nothing new yet. When your studio shares a document, an invoice or an update, it shows here."
          : "You're all caught up. When a client opens, signs or pays something, or messages you, it shows here."}</p>}
        <ul>
          {items.map((a, i) => {
            const Icon = actIcon[a.icon];
            return (
              <motion.li key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }} className="border-b border-border/60 last:border-0">
                <motion.button whileTap={{ scale: 0.98 }} onClick={() => onPick(a)} className="flex w-full items-center gap-3 rounded-[16px] px-1 py-2.5 text-left transition-colors hover:bg-muted/50">
                  <span className="relative grid h-9 w-9 shrink-0 place-items-center text-muted-foreground">
                    <Icon className="h-5 w-5" strokeWidth={1.7} />
                    {a.unread && !read && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-surface" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px]"><span className="font-medium">{a.subject}</span> <span className="text-muted-foreground">{a.verb}</span></span>
                    <span className="block text-[12px] text-muted-foreground">{a.time}</span>
                  </span>
                  <Thumb kind={a.thumb} />
                </motion.button>
              </motion.li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function BellMenu({ items, account, label = "Notifications", onSeen, audience = "studio" }: { items: Activity[]; account: string; label?: string; /** Saves "seen" (live feeds); without it, read is kept for this visit only. */ onSeen?: () => void; /** Who reads it: the studio (its account, what clients did) or a client (what their studio shared). */ audience?: "studio" | "client" }) {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState(false);
  const { open: openSheet } = useSheet();
  const unread = read ? 0 : items.filter((a) => a.unread).length;
  // Opening the bell marks everything read a moment later (so the dots are seen first).
  useEffect(() => {
    if (!open || !unread) return;
    const t = setTimeout(() => { if (onSeen) onSeen(); else setRead(true); }, 1800);
    return () => clearTimeout(t);
  }, [open, unread, onSeen]);
  return (
    <div className="relative">
      <NotifBell count={unread} label={label} onClick={() => setOpen((v) => !v)} />
      <Pop open={open} onClose={() => setOpen(false)} width={380} label={label}>
        <LatestPanel items={items} account={account} read={read} audience={audience} onPick={(a) => { setOpen(false); openSheet(a.sheet); }} />
      </Pop>
    </div>
  );
}

/**
 * Profile dropdown: who you are, settings, upgrade, and a quiet sign-out row at the end.
 * `profile` (workspace users only, never clients) swaps the letter for the user's living
 * avatar and makes "My profile" open the profile studio.
 */
export function ProfileMenu({ name, org, letter, extra, switcher, actions, settings, profile, onSignOut = signOut }: { name: string; org: string; letter: string; extra?: { label: string; to: string } | undefined; switcher?: boolean; actions?: { label: string; icon: React.ReactNode; onClick: () => void }[]; /** Show Settings and Go Pro (they open the Settings sheet). */ settings?: boolean; profile?: boolean; /** Which sign-in this menu ends; the workspace's unless given. */ onSignOut?: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [bye, startSignOut] = useTransition();
  const [signOutError, setSignOutError] = useState("");
  const [switching, setSwitching] = useState(false);
  const [langs, setLangs] = useState(false);
  const leeLang = useLeeLang();
  const scene = profile ? LEE_LANG[leeLang].scene : undefined;
  const me = useSignedInMember();
  const { open: openSheet } = useSheet();
  const tour = useTourHere();
  const go = (tab: string) => { haptic(); setOpen(false); intent.set(`settings:${tab}`); openSheet("settings"); };
  const mood = useEngineMood(!!profile);
  const headline = useProfile().headline.trim();
  const planLabel = usePlanLabel();
  const away = profile && mood === "sleepy";
  const unseen = useUnseenUpdate();
  // Only the owner and admins can look through teammates' eyes.
  const canSwitch = switcher && !!me && (me.role === "owner" || me.role === "admin");
  const logOut = () => {
    haptic(14);
    setSignOutError("");
    startSignOut(async () => {
      // Each sign-out ends in a redirect; only a lost connection gets past it.
      try { await onSignOut(); } catch (e) { unstable_rethrow(e); setSignOutError("We couldn’t reach Quicklee. Check your connection and try again."); }
    });
  };
  const rows: { Icon: typeof User; label: string; badge?: boolean; muted?: boolean; hint?: string; tag?: string; onClick?: () => void }[] = [
    { Icon: User, label: "My profile", badge: true, ...(profile ? { onClick: () => { haptic(); setOpen(false); openSheet("profile"); } } : {}) },
    ...(settings ? [
      { Icon: Settings, label: "Settings", hint: "Connections, plan, help", onClick: () => go("connections") },
      { Icon: Wand2, label: "Branding", hint: "Name and logo clients see", onClick: () => go("branding") },
      { Icon: Asterisk, label: "Plan & billing", ...(planLabel ? { tag: planLabel } : {}), onClick: () => go("plan") },
    ] : []),
    ...(settings ? [{ Icon: Sparkles, label: "What's new", ...(unseen ? { tag: "New" } : {}), onClick: () => { haptic(); setOpen(false); openSheet("updates"); } }] : []),
    // Lee's reply language (the app's own words stay English); a landmark shows for it in the header.
    ...(profile ? [{ Icon: Languages, label: "Lee speaks", hint: LEE_LANG[leeLang].name, onClick: () => { haptic(); setLangs(true); } }] : []),
    // Replays the walkthrough for the page or sheet you're on (the menu closes first).
    ...(tour ? [{ Icon: Compass, label: "Take the tour", hint: tour.def.name.replace(/^./, (c) => c.toUpperCase()), onClick: () => { haptic(); setOpen(false); window.setTimeout(tour.start, 220); } }] : []),
  ];
  return (
    <div className="relative">
      {profile ? (
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => { haptic(); setOpen((v) => !v); }} aria-label={`Profile · ${moodCaption[mood]}`} aria-expanded={open}
          className="av-button relative grid h-10 w-10 shrink-0 place-items-center rounded-full">
          <MyAvatar size={40} hover />
        </motion.button>
      ) : (
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => { haptic(); setOpen((v) => !v); }} aria-label="Profile" aria-expanded={open}
          className="bg-success grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-primary-foreground">{letter}</motion.button>
      )}
      <Pop open={open} onClose={() => { setOpen(false); setSignOutError(""); setSwitching(false); setLangs(false); }} width={switching ? 330 : 280} label="Profile">
        {langs ? (
          <div className="p-1">
            <button onClick={() => setLangs(false)} className="type-footnote mb-2 flex items-center gap-1 px-1 font-medium text-muted-foreground hover:text-foreground">← Back</button>
            <p className="type-footnote mb-2 px-2 text-muted-foreground">Lee answers in this language. Quicklee’s screens stay in English.</p>
            <ul role="listbox" aria-label="Lee speaks" className="menu-rows flex flex-col gap-0.5">
              {LEE_LANGS.map((id) => (
                <li key={id}>
                  <button role="option" aria-selected={id === leeLang} onClick={() => { haptic(); setLeeLang(id); setLangs(false); }}
                    className="flex h-10 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14px] transition-colors hover:bg-muted/70">
                    <span>{LEE_LANG[id].name}</span>
                    {LEE_LANG[id].sub && <span className="truncate text-[12px] text-muted-foreground">{LEE_LANG[id].sub}</span>}
                    {id === leeLang && <Check className="ml-auto h-4 w-4 shrink-0" strokeWidth={2} />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : switching ? (
          <div className="p-1">
            <button onClick={() => setSwitching(false)} className="type-footnote mb-3 flex items-center gap-1 px-1 font-medium text-muted-foreground hover:text-foreground">← Back</button>
            <AccountSwitcher compact onSwitched={() => { setOpen(false); setSwitching(false); }} />
          </div>
        ) : <>
        <div className={`relative flex items-center gap-3 px-3 pb-2 ${profile ? "pt-2" : "pt-1.5"}`}>
          <AnimatePresence>{scene && (
            <motion.div key={scene} className="absolute inset-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 24 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
              <LangScene scene={scene} />
            </motion.div>)}
          </AnimatePresence>
          {profile && <MyAvatar size={52} poke label="Your avatar. Poke it." />}
          <div className="relative min-w-0">
            <p className="truncate text-[14px] font-semibold">{name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{org}</p>
            {profile && headline && <p className="truncate text-[12px] text-muted-foreground">{headline}</p>}
          </div>
        </div>
        <ul className="menu-rows flex flex-col gap-0.5">
          {rows.map(({ Icon, label, badge, muted, hint, tag, onClick }) => (
            <li key={label}>
              <button onClick={onClick} className={`flex h-11 w-full items-center gap-3 rounded-[16px] px-3 text-left text-[14px] transition-colors hover:bg-muted/70 ${muted ? "text-muted-foreground" : ""}`}>
                <Icon className="h-[18px] w-[18px]" />{label}
                {hint && <span className="ml-auto truncate text-[12px] text-muted-foreground">{hint}</span>}
                {tag && <span className={`ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tag === "Starter" ? "capsule text-foreground" : tag === "Ended" ? "tag tag-rose" : "bg-ink text-ink-foreground"}`}>{tag}</span>}
                {badge && (away
                  ? <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.75_0.14_75)]" />Away</span>
                  : <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Active</span>)}
              </button>
            </li>
          ))}
          {canSwitch && (
            <li><button onClick={() => { haptic(); setSwitching(true); }} className="flex h-11 w-full items-center gap-3 rounded-[16px] px-3 text-left text-[14px] transition-colors hover:bg-muted/70"><ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={1.8} />Switch account<span className="ml-auto text-[12px] text-muted-foreground">Team</span></button></li>
          )}
          {actions?.map((a) => (
            <li key={a.label}><button onClick={() => { haptic(); setOpen(false); a.onClick(); }} className="flex h-11 w-full items-center gap-3 rounded-[16px] px-3 text-left text-[14px] transition-colors hover:bg-muted/70 [&_svg]:h-[18px] [&_svg]:w-[18px]">{a.icon}{a.label}</button></li>
          ))}
          {extra && (
            <li><Link href={extra.to} className="flex h-11 w-full items-center gap-3 rounded-[16px] px-3 text-[14px] transition-colors hover:bg-muted/70"><LayoutGrid className="h-[18px] w-[18px]" strokeWidth={1.8} />{extra.label}</Link></li>
          )}
        </ul>
        {signOutError && <p role="alert" className="type-footnote px-3 py-2 text-destructive">{signOutError}</p>}
        {/* Quiet on purpose: signing out is always there, but never the loudest thing in the menu. */}
        <div className="mt-1 border-t border-[var(--hairline)] pt-1">
          <button type="button" onClick={logOut} disabled={bye}
            className="flex h-10 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[13px] text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:opacity-60">
            <LogOut className="h-4 w-4" strokeWidth={1.8} />{bye ? "Signing out…" : "Sign out"}
          </button>
        </div>
        </>}
      </Pop>
    </div>
  );
}

const kindIcon: Record<SearchKind, typeof Eye> = { client: Briefcase, lead: UserPlus, document: FileText, invoice: Receipt, section: LayoutGrid };

function Results({ q, items, onPick }: { q: string; items: SearchItem[]; onPick: (s: SearchItem) => void }) {
  const list = useMemo(() => searchItems(items, q), [items, q]);
  return (
    <ul className="mt-3 flex flex-col gap-2">
      <AnimatePresence initial={false} mode="popLayout">
        {list.map((s, i) => { const Icon = kindIcon[s.kind]; return (
          <motion.li key={s.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.02 * i } }} exit={{ opacity: 0, scale: 0.96 }}>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => onPick(s)}
              className="flex h-14 w-full items-center gap-3 rounded-full px-4 text-left shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors hover:bg-muted/60">
              <Icon className="h-[18px] w-[18px] shrink-0 text-muted-foreground" strokeWidth={1.8} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[14px]">{s.label}</span><span className="block truncate text-[11.5px] text-muted-foreground">{s.sub}</span></span>
            </motion.button>
          </motion.li>); })}
      </AnimatePresence>
      {!list.length && <li className="py-6 text-center text-[13px] text-muted-foreground">Nothing matches “{q}”.</li>}
    </ul>
  );
}

/**
 * Search in the top pill: type to see clients, leads, documents and sections; tap to jump there.
 * The top pill also rides in every sheet's header, so only one copy owns ⌘K (`hotkey`).
 */
export function SearchMenu({ items, hotkey = true }: { items: SearchItem[]; hotkey?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { open: openSheet } = useSheet();
  useAvatarContext("search", open);
  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); input.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);
  const pick = (s: SearchItem) => { setOpen(false); setQ(""); openSheet(s.sheet); };
  return (
    <div className="relative min-w-0 flex-1">
      <label className="flex h-10 min-w-0 items-center gap-2.5 rounded-full pl-3.5 pr-2 text-muted-foreground">
        <Search className="h-4 w-4 shrink-0" />
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Search"
          className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground sm:w-28 lg:w-40" />
        <kbd className="hidden h-6 shrink-0 items-center rounded-full bg-muted px-2 text-[10.5px] font-medium lg:flex">⌘K</kbd>
      </label>
      <Pop open={open} onClose={() => setOpen(false)} width={400} align="left" label="Search">
        <div className="p-2">
          <p className="px-1 text-[14px] font-medium text-foreground/80">Search everything</p>
          <label className="mt-3 flex h-14 items-center gap-2 rounded-full bg-muted/50 px-5 shadow-[0_0_0_1.5px_oklch(0.8_0.12_150),0_0_18px_-4px_oklch(0.8_0.15_150/0.6)] sm:hidden">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Clients, leads, invoices…" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
            <Search className="h-5 w-5 text-muted-foreground" />
          </label>
          <Results q={q} items={items} onPick={pick} />
        </div>
      </Pop>
    </div>
  );
}

/** "+ New": quick ways to start something, each opens the right section. */
export function NewMenu() {
  const [open, setOpen] = useState(false);
  const { open: openSheet } = useSheet();
  const { can, actor } = useAccess();
  const go = (id: string, want?: string) => { setOpen(false); if (want) intent.set(want); openSheet(id); };
  const canCreate = !actor || ["owner", "admin", "manager"].includes(actor.role);
  const rows = [
    { Icon: FolderKanban, label: "New project", hint: "Client, scope, quote and team", sheet: "projects", want: "new-project", show: can("projects") && canCreate },
    { Icon: UserPlus, label: "New lead", hint: "Add someone who reached out", sheet: "leads", want: "new-lead", show: can("leads") },
    { Icon: FileText, label: "New proposal", hint: "Lee prices it from a one-line brief", sheet: "documents", want: "new-proposal", show: can("documents") },
    { Icon: Receipt, label: "New invoice", hint: "Client pays by UPI from the link", sheet: "documents", want: "new-invoice", show: can("documents") },
    { Icon: Briefcase, label: "Add client", hint: "Profile, billing and portal login", sheet: "clients", want: "new-client", show: can("clients") },
    { Icon: Sparkles, label: "Schedule a post", hint: "Plan this week's marketing", sheet: "marketing", want: "new-post", show: can("marketing") },
  ].filter((r) => r.show);
  return (
    <div className="relative mr-4 rounded-full">
      <motion.button whileTap={{ scale: 0.92 }} onClick={() => { haptic(); setOpen((v) => !v); }} aria-expanded={open}
        className="flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground">
        <motion.span animate={{ rotate: open ? 45 : 0 }} className="grid"><Plus className="h-4 w-4" /></motion.span> <span className="hidden min-[380px]:inline">New</span>
      </motion.button>
      <PeelFilm />
      <Pop open={open} onClose={() => setOpen(false)} width={300} label="Create new">
        <ul className="menu-rows flex flex-col gap-0.5">
          {rows.map(({ Icon, label, hint, sheet, want }) => (
            <li key={label}>
              <button onClick={() => go(sheet, want)} className="flex w-full items-center gap-3 rounded-[18px] px-3 py-2.5 text-left transition-colors hover:bg-muted/70">
                <span className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-[12px]"><Icon className="h-[17px] w-[17px]" strokeWidth={1.9} /></span>
                <span className="min-w-0"><span className="block text-[14px]">{label}</span><span className="block truncate text-[11.5px] text-muted-foreground">{hint}</span></span>
              </button>
            </li>
          ))}
        </ul>
        {can("tools") && <DocButton onClick={() => go("tools")} />}
      </Pop>
    </div>
  );
}

export function NotifBell({ count, label = "Notifications", onClick }: { count: number; label?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} aria-label={`${label}${count ? ` · ${count} new` : ""}`} className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn transition-transform hover:scale-105">
      <span className={`grid origin-top ${count ? "anim-bell" : ""}`}>
        <Bell className="h-[18px] w-[18px]" />
      </span>
      {count > 0 && (
        <motion.span key={count} initial={{ scale: 0 }} animate={{ scale: [0, 1.2, 1] }} transition={{ duration: 0.45 }}
          className="notif-badge absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10.5px] font-semibold leading-none">
          {count > 9 ? "9+" : count}
        </motion.span>
      )}
    </button>
  );
}
