"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Gift, LogOut, Sparkles } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { claimGiftAction } from "@/app/actions/gifts";
import { signOut } from "@/app/auth/actions";
import { AuthShell, PrimaryButton } from "@/components/auth/Auth";
import { PlanPass, planTone } from "@/components/portal/PlanPass";
import { planOf } from "@/data/billing";
import { giftLength, giftPerks, type GiftPerk } from "@/data/gifts";
import { useReducedMotion } from "@/lib/motion-pref";

// /gift/<token> (drizzle/0034_gift_links.sql). Signed out: what's inside, then create an account or
// sign in and come straight back. Signed in: Unwrap → the lid lifts, confetti, the plan pass, then
// a three-step welcome to what the plan unlocks.

export type GiftView = { plan: string; days: number; for: string | null; from: string; message: string | null; expires: string };
type Viewer = { kind: "out" } | { kind: "client" } | { kind: "owner"; seed: string; claimed: boolean };

const ease = [0.22, 1, 0.36, 1] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

type Claim = (token: string) => Promise<{ ok: true; plan: string; days: number; ends: string } | { ok: false; error: string }>;

export function GiftUnwrap({ token, gift, viewer, claim = claimGiftAction }: { token: string; gift: GiftView; viewer: Viewer; /** Swapped only by local previews. */ claim?: Claim }) {
  const path = `/gift/${token}`;
  const plan = planOf(gift.plan);
  const length = giftLength(gift.days);
  const perks = useMemo(() => giftPerks(gift.plan), [gift.plan]);
  const [phase, setPhase] = useState<"closed" | "opening" | "open" | "tour">("closed");
  const [ends, setEnds] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const still = useReducedMotion();
  const router = useRouter();

  const unwrap = () => {
    setError("");
    start(async () => {
      const r = await claim(token).catch(() => ({ ok: false as const, error: "Couldn't unwrap the gift. Try again." }));
      if (!r.ok) return setError(r.error);
      setEnds(r.ends);
      setPhase("opening");
      window.setTimeout(() => setPhase("open"), still ? 0 : 1100);
    });
  };
  const home = () => { window.location.href = "/"; };

  if (phase === "open" || phase === "tour") {
    if (phase === "tour") {
      const perk = perks[step]!;
      const last = step === Math.min(perks.length, 3) - 1;
      return (
        <AuthShell title="Here's what you can do now" sub={`${plan.name} is on, for ${length}.`}>
          <ol className="mb-6 flex gap-2" aria-label={`Step ${step + 1} of ${Math.min(perks.length, 3)}`}>
            {perks.slice(0, 3).map((p, i) => <li key={p.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]"><motion.span className="bg-progress block h-full rounded-full" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.4 }} /></li>)}
          </ol>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={perk.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease }}>
              <PerkCard perk={perk} plan={gift.plan} />
            </motion.div>
          </AnimatePresence>
          <div className="mt-6 flex flex-col gap-3">
            <PrimaryButton type="button" onClick={() => (last ? home() : setStep(step + 1))}>{last ? <>Go to my workspace <ArrowRight className="h-4 w-4" /></> : <>Next <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
            {!last && <button type="button" onClick={home} className="type-subhead text-muted-foreground underline-offset-4 hover:underline">Skip to my workspace</button>}
          </div>
        </AuthShell>
      );
    }
    return (
      <AuthShell title="It's yours!" sub={<>You&apos;ve unwrapped <b className="text-foreground">{length} of {plan.name}</b>{gift.from ? <>, from {gift.from}</> : null}. Nothing to pay, and it never renews by itself.</>}>
        <motion.div initial={still ? false : { opacity: 0, y: 24, scale: 0.92, rotate: -3 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 16 }}>
          <PlanPass plan={gift.plan} until={ends} seed={viewer.kind === "owner" ? viewer.seed : token} gift label="Yours, free" />
        </motion.div>
        <p className="type-footnote mt-4 text-muted-foreground">When it ends you go back to Starter, and everything you made stays. You&apos;ll see it in Settings → Plan &amp; billing.</p>
        <div className="mt-6"><PrimaryButton type="button" onClick={() => setPhase("tour")}><Sparkles className="h-4 w-4" />See what you can do</PrimaryButton></div>
      </AuthShell>
    );
  }

  const title = gift.for ? `${gift.for}, you've got a gift` : "You've got a gift";
  const sub = <>{gift.from} sent you <b className="text-foreground">{length} of Quicklee {plan.name}</b>, free.</>;
  const box = <GiftBox plan={gift.plan} opening={phase === "opening"} still={still} />;
  const inside = (
    <>
      {gift.message && <blockquote className="type-callout mb-5 rounded-[16px] bg-foreground/[0.04] px-4 py-3 italic">&ldquo;{gift.message}&rdquo;<span className="type-footnote mt-1 block not-italic text-muted-foreground">— {gift.from}</span></blockquote>}
      <p className="type-footnote mb-2 font-semibold uppercase tracking-[0.08em] text-muted-foreground">What&apos;s inside</p>
      <ul className="type-subhead mb-6 space-y-2.5">
        {perks.slice(0, 3).map((p) => <li key={p.id} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={3} />{p.title}</li>)}
        <li className="flex gap-3 text-muted-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} />No card needed. Nothing renews by itself.</li>
      </ul>
    </>
  );
  const err = error && <p role="alert" className="type-footnote mb-4 rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>;
  const until = <p className="type-footnote mt-4 text-center text-muted-foreground">This link works until {day(gift.expires)}.</p>;

  if (viewer.kind === "client") {
    return (
      <AuthShell title={title} sub={<>This gift is for a studio account. You&apos;re signed in to a client portal, so sign out and sign in (or create an account) as a freelancer or agency.</>}>
        {box}{err}
        <PrimaryButton type="button" disabled={busy} onClick={() => start(async () => { await signOut(path); })}><LogOut className="h-4 w-4" />{busy ? "Signing out…" : "Sign out and continue"}</PrimaryButton>
      </AuthShell>
    );
  }
  if (viewer.kind === "owner" && viewer.claimed && phase === "closed") {
    return (
      <AuthShell title="You've already unwrapped this" sub={<>{length} of {plan.name} is on your workspace. See it in Settings → Plan &amp; billing.</>}>
        {box}
        <PrimaryButton type="button" onClick={home}>Go to my workspace <ArrowRight className="h-4 w-4" /></PrimaryButton>
      </AuthShell>
    );
  }
  if (viewer.kind === "owner") {
    return (
      <AuthShell title={title} sub={sub}>
        {box}{inside}{err}
        <PrimaryButton type="button" disabled={busy || phase === "opening"} onClick={unwrap}><Gift className="h-4 w-4" />{busy || phase === "opening" ? "Unwrapping…" : "Unwrap my gift"}</PrimaryButton>
        {until}
      </AuthShell>
    );
  }
  return (
    <AuthShell title={title} sub={sub} footer={<>Already have an account? <Link href={`/login?next=${encodeURIComponent(path)}`} className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in to unwrap</Link></>}>
      {box}{inside}
      <PrimaryButton type="button" onClick={() => router.push(`/signup?next=${encodeURIComponent(path)}`)}><Gift className="h-4 w-4" />Create my account to unwrap <ArrowRight className="h-4 w-4" /></PrimaryButton>
      {until}
    </AuthShell>
  );
}

function PerkCard({ perk, plan }: { perk: GiftPerk; plan: string }) {
  const tone = planTone(plan);
  return (
    <div className="rounded-[24px] p-6 text-white shadow-[0_18px_40px_-18px_var(--glow)]" style={{ background: tone.bg, ["--glow" as string]: tone.glow }}>
      <Sparkles className="h-6 w-6 opacity-90" />
      <h2 className="type-title-2 mt-4 font-semibold tracking-[-0.02em]">{perk.title}</h2>
      <p className="type-callout mt-2 opacity-85">{perk.body}</p>
    </div>
  );
}

/* ---------- The box: wrapped in the plan's colour, bobbing gently; the lid flies off on unwrap ---------- */

const CONFETTI = ["oklch(0.82 0.15 85)", "oklch(0.72 0.17 25)", "oklch(0.7 0.16 268)", "oklch(0.78 0.14 160)", "oklch(0.8 0.12 320)", "oklch(0.95 0.02 90)"];

function GiftBox({ plan, opening, still }: { plan: string; opening: boolean; still: boolean }) {
  const tone = planTone(plan);
  const bits = useMemo(() => Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * Math.PI * 2 + ((i * 37) % 10) / 20;
    const d = 90 + ((i * 53) % 70);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8 - 40, r: (i * 97) % 360, c: CONFETTI[i % CONFETTI.length]!, w: 6 + (i % 3) * 2, round: i % 4 === 0 };
  }), []);
  const ribbon = "oklch(0.97 0.02 90)";
  return (
    <div className="relative mx-auto mb-6 h-[200px] w-[220px]" aria-hidden>
      <motion.div className="absolute inset-0" animate={opening || still ? { y: 0 } : { y: [0, -6, 0] }} transition={opening || still ? { duration: 0.2 } : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
        {/* glow */}
        <motion.div className="absolute left-1/2 top-[70px] h-[150px] w-[150px] -translate-x-1/2 rounded-full blur-2xl" style={{ background: tone.glow }}
          animate={opening ? { scale: [1, 1.9], opacity: [0.6, 0] } : { scale: 1, opacity: 0.45 }} transition={{ duration: 0.9, ease }} />
        {/* body */}
        <motion.div className="absolute left-[34px] top-[92px] h-[96px] w-[152px] overflow-hidden rounded-[18px] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.45)]" style={{ background: tone.bg }}
          animate={opening ? { scale: 0.94, y: 6 } : { scale: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
          <span className="absolute inset-y-0 left-1/2 w-[22px] -translate-x-1/2" style={{ background: ribbon }} />
          <span className="absolute inset-x-0 top-0 h-[10px] bg-black/10" />
        </motion.div>
        {/* lid + bow */}
        <motion.div className="absolute left-[24px] top-[62px] h-[38px] w-[172px]" style={{ transformOrigin: "20% 100%" }}
          animate={opening ? { y: -150, x: -30, rotate: -28, opacity: 0 } : still ? {} : { rotate: [0, -1.5, 1.5, 0] }}
          transition={opening ? { duration: 0.75, ease } : { duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}>
          <span className="absolute inset-0 rounded-[14px] shadow-[0_8px_18px_-10px_rgba(0,0,0,0.5)]" style={{ background: tone.bg }} />
          <span className="absolute inset-y-0 left-1/2 w-[22px] -translate-x-1/2" style={{ background: ribbon }} />
          <span className="absolute -top-[30px] left-1/2 h-[34px] w-[46px] -translate-x-[95%] rotate-[-18deg] rounded-[50%_50%_12px_50%] border-[7px]" style={{ borderColor: ribbon }} />
          <span className="absolute -top-[30px] left-1/2 h-[34px] w-[46px] -translate-x-[5%] rotate-[18deg] rounded-[50%_50%_50%_12px] border-[7px]" style={{ borderColor: ribbon }} />
          <span className="absolute -top-[10px] left-1/2 h-[16px] w-[18px] -translate-x-1/2 rounded-[6px]" style={{ background: ribbon }} />
        </motion.div>
        {/* sparkles while closed */}
        {!opening && !still && [0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute text-[oklch(0.82_0.15_85)]" style={{ left: [18, 186, 160][i], top: [70, 52, 150][i] }}
            animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }}>
            <Sparkles className="h-4 w-4" />
          </motion.span>
        ))}
      </motion.div>
      {/* confetti */}
      {opening && !still && bits.map((b, i) => (
        <motion.span key={i} className="absolute left-1/2 top-[96px] block" style={{ width: b.w, height: b.round ? b.w : b.w * 1.8, background: b.c, borderRadius: b.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }} animate={{ x: b.x, y: [0, b.y, b.y + 90], rotate: b.r + 360, opacity: [1, 1, 0] }}
          transition={{ duration: 1.3, ease: "easeOut", times: [0, 0.5, 1] }} />
      ))}
    </div>
  );
}
