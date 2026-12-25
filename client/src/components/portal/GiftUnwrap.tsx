"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Clock, Gift, Globe, HardDrive, Infinity as Unlimited, LogOut, MessageCircle, Palette, Sparkles, Users, type LucideIcon } from "lucide-react";
import { useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { claimGiftAction } from "@/app/actions/gifts";
import { signOut } from "@/app/auth/actions";
import { AuthShell, PrimaryButton } from "@/components/auth/Auth";
import { Lockup } from "@/components/brand/Brand";
import { PlanPass, planTone } from "@/components/portal/PlanPass";
import { planOf } from "@/data/billing";
import { giftLength, giftPerks, type GiftPerk } from "@/data/gifts";
import { useReducedMotion } from "@/lib/motion-pref";

// /gift/<token> (drizzle/0034_gift_links.sql). Signed out: what's inside, then create an account or
// sign in and come straight back. Signed in: Unwrap → a flash, the lid flies off, confetti falls
// over the whole screen, the plan pass lands with a shine, then a short tour of what it unlocks.

export type GiftView = { plan: string; days: number; for: string | null; from: string; message: string | null; expires: string };
type Viewer = { kind: "out" } | { kind: "client" } | { kind: "owner"; seed: string; claimed: boolean };
type Claim = (token: string) => Promise<{ ok: true; plan: string; days: number; ends: string } | { ok: false; error: string }>;

const ease = [0.22, 1, 0.36, 1] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const giftTitle = (g: Pick<GiftView, "for">) => (g.for ? `${g.for}, you've got a gift` : "You've got a gift");
export const giftSub = (g: Pick<GiftView, "from" | "days" | "plan">) => <>{g.from} sent you <b className="text-foreground">{giftLength(g.days)} of Quicklee {planOf(g.plan).name}</b>, free.</>;

/** What each perk looks like on the tour, and where "Try it" goes in the workspace. */
const PERK_LOOK: Record<GiftPerk["id"], { Icon: LucideIcon; bg: string; href: string; cta: string }> = {
  team: { Icon: Users, bg: "linear-gradient(135deg, oklch(0.55 0.13 155), oklch(0.38 0.1 165))", href: "/?sheet=team", cta: "Invite your team" },
  lee: { Icon: MessageCircle, bg: "linear-gradient(135deg, oklch(0.56 0.19 268), oklch(0.4 0.18 280))", href: "/", cta: "Meet Lee" },
  unlimited: { Icon: Unlimited, bg: "linear-gradient(135deg, oklch(0.6 0.15 235), oklch(0.43 0.15 250))", href: "/?sheet=clients", cta: "Add a client" },
  portal: { Icon: Globe, bg: "linear-gradient(135deg, oklch(0.58 0.12 195), oklch(0.4 0.1 205))", href: "/?sheet=clients", cta: "Open Clients" },
  brand: { Icon: Palette, bg: "linear-gradient(135deg, oklch(0.56 0.19 305), oklch(0.4 0.17 292))", href: "/?sheet=settings", cta: "Add your logo" },
  storage: { Icon: HardDrive, bg: "linear-gradient(135deg, oklch(0.45 0.03 260), oklch(0.3 0.02 260))", href: "/?sheet=projects", cta: "Open Projects" },
};

export function GiftUnwrap({ token, gift, viewer, claim = claimGiftAction }: { token: string; gift: GiftView; viewer: Viewer; /** Swapped only by local previews. */ claim?: Claim }) {
  const path = `/gift/${token}`;
  const plan = planOf(gift.plan);
  const length = giftLength(gift.days);
  const perks = useMemo(() => giftPerks(gift.plan).slice(0, 3), [gift.plan]);
  const [phase, setPhase] = useState<"closed" | "opening" | "open" | "tour">("closed");
  const [ends, setEnds] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const still = useReducedMotion();
  const router = useRouter();
  const boxRef = useRef<HTMLDivElement>(null);

  const unwrap = () => {
    setError("");
    start(async () => {
      const r = await claim(token).catch(() => ({ ok: false as const, error: "Couldn't unwrap the gift. Try again." }));
      if (!r.ok) return setError(r.error);
      setEnds(r.ends);
      const rect = boxRef.current?.getBoundingClientRect();
      if (rect && !still) setBurst({ x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.45 });
      setPhase("opening");
      window.setTimeout(() => setPhase("open"), still ? 0 : 1000);
    });
  };
  const home = () => { window.location.href = "/"; };
  const confetti = burst && <Confetti key="confetti" origin={burst} onDone={() => setBurst(null)} />;

  if (phase === "tour") {
    const perk = perks[step]!;
    const last = step === perks.length - 1;
    return (
      <AuthShell scene="gift" title="Here's what you can do now" sub={`${plan.name} is on, for ${length}. ${step + 1} of ${perks.length}`}>
        <ol className="mb-5 flex gap-2" aria-hidden>
          {perks.map((p, i) => <li key={p.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]"><motion.span className="bg-progress block h-full rounded-full" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.4 }} /></li>)}
        </ol>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={perk.id} initial={{ opacity: 0, x: 28, rotate: 1.5 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={{ opacity: 0, x: -28, rotate: -1.5 }} transition={{ duration: 0.35, ease }}>
            <PerkCard perk={perk} />
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 flex flex-col gap-3">
          <PrimaryButton type="button" onClick={() => (last ? home() : setStep(step + 1))}>{last ? <>Go to my workspace <ArrowRight className="h-4 w-4" /></> : <>Next <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
          {!last && <button type="button" onClick={home} className="type-subhead text-muted-foreground underline-offset-4 hover:underline">Skip to my workspace</button>}
        </div>
      </AuthShell>
    );
  }

  if (phase === "open") {
    return (
      <AuthShell scene="gift" title="It's yours!" sub={<>You&apos;ve unwrapped <b className="text-foreground">{length} of {plan.name}</b>{gift.from ? <>, from {gift.from}</> : null}. Nothing to pay, and it never renews by itself.</>}>
        <motion.div className="relative" initial={still ? false : { opacity: 0, y: 40, scale: 0.85, rotate: -6 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 170, damping: 15 }}>
          <PlanPass plan={gift.plan} until={ends} seed={viewer.kind === "owner" ? viewer.seed : token} gift label="Yours, free" />
          {!still && (
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px]" aria-hidden>
              <motion.span className="absolute inset-y-[-20%] w-[38%] -skew-x-[18deg]" style={{ background: "linear-gradient(90deg, transparent, rgb(255 255 255 / 0.38), transparent)" }}
                initial={{ left: "-45%" }} animate={{ left: "120%" }} transition={{ delay: 0.55, duration: 1.1, ease: "easeInOut" }} />
            </span>
          )}
        </motion.div>
        <p className="type-footnote mt-4 text-muted-foreground">When it ends you go back to Starter, and everything you made stays. You&apos;ll find it in Settings → Plan &amp; billing.</p>
        <div className="mt-6"><PrimaryButton type="button" onClick={() => setPhase("tour")}><Sparkles className="h-4 w-4" />See what you can do</PrimaryButton></div>
        {confetti}
      </AuthShell>
    );
  }

  const box = <div ref={boxRef}><GiftBox plan={gift.plan} opening={phase === "opening"} still={still} /></div>;
  const err = error && <p role="alert" className="type-footnote mb-4 rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>;
  const until = <p className="type-footnote mt-4 flex items-center justify-center gap-1.5 text-foreground/75"><Clock className="h-3.5 w-3.5" />This link works until {day(gift.expires)}</p>;

  if (viewer.kind === "client") {
    return (
      <AuthShell scene="gift" title={giftTitle(gift)} sub={<>This gift is for a studio account. You&apos;re signed in to a client portal, so sign out and sign in (or create an account) as a freelancer or agency.</>}>
        {box}{err}
        <PrimaryButton type="button" disabled={busy} onClick={() => start(async () => { await signOut(path); })}><LogOut className="h-4 w-4" />{busy ? "Signing out…" : "Sign out and continue"}</PrimaryButton>
      </AuthShell>
    );
  }
  if (viewer.kind === "owner" && viewer.claimed && phase === "closed") {
    return (
      <AuthShell scene="gift" title="You've already unwrapped this" sub={<>{length} of {plan.name} is on your workspace. See it in Settings → Plan &amp; billing.</>}>
        {box}
        <PrimaryButton type="button" onClick={home}>Go to my workspace <ArrowRight className="h-4 w-4" /></PrimaryButton>
      </AuthShell>
    );
  }
  if (viewer.kind === "owner") {
    return (
      <AuthShell scene="gift" title={giftTitle(gift)} sub={giftSub(gift)}>
        {box}<GiftInside gift={gift} />{err}
        <PrimaryButton type="button" disabled={busy || phase === "opening"} onClick={unwrap}><Gift className="h-4 w-4" />{busy || phase === "opening" ? "Unwrapping…" : "Unwrap my gift"}</PrimaryButton>
        {until}{confetti}
      </AuthShell>
    );
  }
  return (
    <AuthShell scene="gift" title={giftTitle(gift)} sub={giftSub(gift)} footer={<>Already have an account? <Link href={`/login?next=${encodeURIComponent(path)}`} className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in to unwrap</Link></>}>
      {box}<GiftInside gift={gift} />
      <PrimaryButton type="button" onClick={() => router.push(`/signup?next=${encodeURIComponent(path)}`)}><Gift className="h-4 w-4" />Create my account to unwrap <ArrowRight className="h-4 w-4" /></PrimaryButton>
      {until}
    </AuthShell>
  );
}

/** The message and "What's inside", shared by the gift page and the founder's preview in Admin → Gifts. */
export function GiftInside({ gift }: { gift: Pick<GiftView, "plan" | "from" | "message"> }) {
  const perks = giftPerks(gift.plan).slice(0, 3);
  return (
    <>
      {gift.message && <blockquote className="type-callout mb-5 rounded-[16px] bg-foreground/[0.04] px-4 py-3 italic">&ldquo;{gift.message}&rdquo;<span className="type-footnote mt-1 block not-italic text-muted-foreground">— {gift.from}</span></blockquote>}
      <p className="type-footnote mb-2 font-semibold uppercase tracking-[0.08em] text-muted-foreground">What&apos;s inside</p>
      <ul className="type-subhead mb-6 space-y-2.5">
        {perks.map((p) => <li key={p.id} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={3} />{p.title}</li>)}
        <li className="flex gap-3 text-muted-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} />No card needed. Nothing renews by itself.</li>
      </ul>
    </>
  );
}

/** A small copy of the gift page as the person will see it, for Admin → Gifts. */
export function GiftPreview({ gift }: { gift: GiftView }) {
  return (
    <div className="rounded-[28px] border border-foreground/10 bg-background p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.5)]">
      <Lockup height={24} className="mb-4 block" />
      <h3 className="type-title-3 font-semibold">{giftTitle(gift)}</h3>
      <p className="type-subhead mt-1 text-muted-foreground">{giftSub(gift)}</p>
      <div className="-my-3 origin-center scale-[0.8]"><GiftBox plan={gift.plan} opening={false} still={false} /></div>
      <GiftInside gift={gift} />
      <span className="type-callout flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-ink-foreground"><Gift className="h-4 w-4" />Create my account to unwrap</span>
    </div>
  );
}

function PerkCard({ perk }: { perk: GiftPerk }) {
  const { Icon, bg, href, cta } = PERK_LOOK[perk.id];
  return (
    <div className="relative overflow-hidden rounded-[26px] p-6 text-white shadow-[0_22px_44px_-22px_rgba(0,0,0,0.6)]" style={{ background: bg }}>
      <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(160deg, rgb(255 255 255 / 0.22), transparent 45%)" }} aria-hidden />
      <Icon className="pointer-events-none absolute -bottom-6 -right-4 h-36 w-36 opacity-[0.13]" strokeWidth={1.5} aria-hidden />
      <span className="relative grid h-12 w-12 place-items-center rounded-[14px] bg-white/18 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] backdrop-blur"><Icon className="h-6 w-6" /></span>
      <h2 className="type-title-2 relative mt-5 font-semibold tracking-[-0.02em]">{perk.title}</h2>
      <p className="type-callout relative mt-2 max-w-[34ch] opacity-90">{perk.body}</p>
      <Link href={href} className="type-subhead relative mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/18 px-4 font-semibold backdrop-blur transition-colors hover:bg-white/28">{cta}<ArrowRight className="h-4 w-4" /></Link>
    </div>
  );
}

/* ---------- The box: glossy, wrapped in the plan's colour, bobbing over its shadow ---------- */

const RIBBON = "linear-gradient(90deg, oklch(0.86 0.05 85), oklch(0.99 0.015 90) 45%, oklch(0.84 0.05 80))";
const GLOSS = "linear-gradient(155deg, rgb(255 255 255 / 0.42), rgb(255 255 255 / 0.08) 38%, transparent 55%)";
const SHADE = "linear-gradient(to top, rgb(0 0 0 / 0.28), transparent 55%)";

function GiftBox({ plan, opening, still }: { plan: string; opening: boolean; still: boolean }) {
  const tone = planTone(plan);
  const bob = !opening && !still;
  return (
    <motion.div className="relative mx-auto mb-4 h-[200px] w-[220px] max-sm:-my-3 max-sm:scale-[0.85]" aria-hidden
      {...(bob && { whileHover: { rotate: [0, -4, 4, -2, 0], transition: { duration: 0.55 } }, whileTap: { scale: 0.95, rotate: [0, -6, 6, 0], transition: { duration: 0.35 } } })}>
      {/* the shadow on the table: smaller while the box is up */}
      <motion.span className="absolute bottom-[2px] left-1/2 h-[16px] w-[150px] -translate-x-1/2 rounded-[50%] bg-black/35 blur-[6px]"
        animate={opening ? { opacity: 0.15, scaleX: 0.9 } : bob ? { scaleX: [1, 0.86, 1], opacity: [0.55, 0.35, 0.55] } : { opacity: 0.5 }}
        transition={bob ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }} />
      <motion.div className="absolute inset-0" animate={bob ? { y: [0, -8, 0] } : { y: 0 }} transition={bob ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}>
        <motion.div className="absolute left-1/2 top-[64px] h-[150px] w-[150px] -translate-x-1/2 rounded-full blur-2xl" style={{ background: tone.glow }}
          animate={opening ? { scale: [1, 2.2], opacity: [0.7, 0] } : { scale: 1, opacity: 0.5 }} transition={{ duration: 0.9, ease }} />
        {/* body */}
        <motion.div className="absolute left-[34px] top-[90px] h-[98px] w-[152px] overflow-hidden rounded-[18px] shadow-[0_18px_30px_-16px_rgba(0,0,0,0.55),inset_0_1px_0_rgb(255_255_255/0.3)]" style={{ background: tone.bg }}
          animate={opening ? { scale: 0.92, y: 8 } : { scale: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
          <span className="absolute inset-0" style={{ background: GLOSS }} />
          <span className="absolute inset-0" style={{ background: SHADE }} />
          <span className="absolute inset-y-0 left-1/2 w-[24px] -translate-x-1/2 shadow-[0_0_8px_rgb(0_0_0/0.18)]" style={{ background: RIBBON }} />
          <span className="absolute inset-x-0 top-0 h-[12px] bg-black/20" />
          <span className="absolute left-[14px] top-[22px] h-[46px] w-[10px] rounded-full bg-white/30 blur-[2px]" />
        </motion.div>
        {/* lid + bow */}
        <motion.div className="absolute left-[24px] top-[60px] h-[40px] w-[172px]" style={{ transformOrigin: "20% 100%" }}
          animate={opening ? { y: -170, x: -40, rotate: -32, opacity: 0 } : bob ? { rotate: [0, -1.5, 1.5, 0] } : {}}
          transition={opening ? { duration: 0.7, ease } : { duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}>
          <span className="absolute inset-0 overflow-hidden rounded-[14px] shadow-[0_10px_18px_-10px_rgba(0,0,0,0.6),inset_0_1px_0_rgb(255_255_255/0.35)]" style={{ background: tone.bg }}>
            <span className="absolute inset-0" style={{ background: GLOSS }} />
            <span className="absolute inset-y-0 left-1/2 w-[24px] -translate-x-1/2" style={{ background: RIBBON }} />
          </span>
          <Loop side="left" />
          <Loop side="right" />
          <span className="absolute -top-[11px] left-1/2 h-[18px] w-[20px] -translate-x-1/2 rounded-[7px] shadow-[0_2px_4px_rgb(0_0_0/0.25)]" style={{ background: RIBBON }} />
        </motion.div>
        {bob && [0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute text-[oklch(0.84_0.15_85)]" style={{ left: [14, 190, 168][i], top: [64, 44, 150][i] }}
            animate={{ scale: [0, 1, 0], opacity: [0, 1, 0], rotate: [0, 90] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }}>
            <Sparkles className="h-4 w-4" />
          </motion.span>
        ))}
      </motion.div>
    </motion.div>
  );
}

function Loop({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  return (
    <span className={`absolute -top-[32px] left-1/2 h-[36px] w-[48px] ${left ? "-translate-x-[94%] rotate-[-16deg] rounded-[55%_55%_12px_55%]" : "-translate-x-[6%] rotate-[16deg] rounded-[55%_55%_55%_12px]"}`}
      style={{ background: RIBBON, boxShadow: "0 3px 6px rgb(0 0 0 / 0.25)" }}>
      <span className={`absolute inset-[9px] bg-black/12 ${left ? "rounded-[55%_55%_8px_55%]" : "rounded-[55%_55%_55%_8px]"}`} style={{ boxShadow: "inset 0 2px 3px rgb(0 0 0 / 0.3)" }} />
    </span>
  );
}

/* ---------- Confetti over the whole screen, from the box, falling with gravity ---------- */

const COLORS = ["oklch(0.84 0.16 85)", "oklch(0.72 0.18 25)", "oklch(0.68 0.17 268)", "oklch(0.78 0.15 160)", "oklch(0.8 0.13 320)", "oklch(0.97 0.02 90)", "oklch(0.75 0.14 200)"];

function Confetti({ origin, onDone }: { origin: { x: number; y: number }; onDone: () => void }) {
  const fall = typeof window === "undefined" ? 900 : window.innerHeight - origin.y + 60;
  const bits = useMemo(() => Array.from({ length: 90 }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    const a = -Math.PI / 2 + (r(1) - 0.5) * Math.PI * 1.5;
    const speed = 180 + r(2) * 320;
    return {
      x: Math.cos(a) * speed * 1.4, up: Math.sin(a) * speed, drift: (r(3) - 0.5) * 160,
      spin: (r(4) - 0.5) * 1080, flip: r(5) > 0.5 ? 720 : -720, dur: 2.2 + r(6) * 1.3,
      c: COLORS[i % COLORS.length]!, w: 6 + Math.round(r(7) * 5), round: i % 5 === 0,
    };
  }), []);
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden>
      <motion.span className="absolute h-24 w-24 rounded-full" style={{ left: origin.x - 48, top: origin.y - 48, background: "radial-gradient(circle, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0) 70%)" }}
        initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 7, opacity: 0 }} transition={{ duration: 0.65, ease: "easeOut" }} />
      {bits.map((b, i) => (
        <motion.span key={i} className="absolute block" style={{ left: origin.x, top: origin.y, width: b.w, height: b.round ? b.w : b.w * 1.9, background: b.c, borderRadius: b.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, rotate: 0, rotateY: 0, opacity: 1 }}
          animate={{ x: [0, b.x * 0.55, b.x + b.drift], y: [0, b.up, fall], rotate: b.spin, rotateY: b.flip, opacity: [1, 1, 1, 0] }}
          transition={{ duration: b.dur, times: [0, 0.28, 1], ease: ["easeOut", "easeIn"], opacity: { duration: b.dur, times: [0, 0.3, 0.85, 1] } }}
          {...(i === 0 && { onAnimationComplete: () => { window.setTimeout(onDone, 1500); } })} />
      ))}
    </div>,
    document.body,
  ) as ReactNode;
}
