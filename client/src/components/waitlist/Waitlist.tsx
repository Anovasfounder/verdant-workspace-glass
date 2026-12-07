"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Check, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { joinWaitlistAction } from "@/app/actions/waitlist";
import { Lee, Lockup } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { reveal, REVEAL_EASE } from "@/components/portal/reveal";
import { Segmented } from "@/components/portal/Widgets";
import "./waitlist.css";

type Kind = "freelancer" | "agency";
type Spot = { code: string; place: number; referrals: number; total: number; existing: boolean };

const STORE = "quicklee-waitlist:v1";
/** Below this the live count reads as "almost nobody", so the page invites people to be first instead. */
const SHOW_COUNT_FROM = 25;

const FEATURES: { icon: GlossName; title: string; body: string }[] = [
  { icon: "wallet", title: "Get paid, not ghosted", body: "UPI and bank payments, milestone plans and polite reminders that go out before a due date slips." },
  { icon: "briefcase", title: "A portal clients love", body: "Every client gets a private link to their project, files and payments. No accounts, no passwords." },
  { icon: "documents", title: "Quote to signed in minutes", body: "Proposals, contracts and GST invoices drafted for you, sent, viewed and e-signed in one place." },
  { icon: "wand", title: "Lee does the busywork", body: "Your assistant plans the day, chases what's overdue and tells you exactly what needs you next." },
];

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function Waitlist({ total, refCode }: { total: number | null; refCode: string | null }) {
  const root = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>("freelancer");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [spot, setSpot] = useState<Spot | null>(null);
  const [busy, start] = useTransition();

  // Coming back after joining shows your spot again.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Spot | null;
      if (saved?.code) setSpot({ ...saved, existing: true });
    } catch { /* ignore a broken entry */ }
  }, []);

  // Pointer parallax for the floating scene: two CSS variables, updated once per frame.
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--mx", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--my", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);

  function submit() {
    setError("");
    if (!email.trim()) { setError("Add your email to save a spot."); document.getElementById("wl-email")?.focus(); return; }
    start(async () => {
      const form = document.getElementById("wl-form") as HTMLFormElement | null;
      const website = (form?.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
      const r = await joinWaitlistAction({ email, kind, ref: refCode, website });
      if (!r.ok) { setError(r.message); return; }
      const next: Spot = { code: r.code, place: r.place, referrals: r.referrals, total: r.total, existing: r.existing };
      setSpot(next);
      try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private mode */ }
    });
  }

  function reset() {
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
    setSpot(null);
    setEmail("");
  }

  const count = spot?.total ?? total;

  return (
    <div ref={root} className="wl-root dark">
      <Stage />
      {/* The product scene floats around the hero only, so it scrolls away with it. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[100svh] min-h-[760px]"><Scene /></div>

      <header className="relative z-10 mx-auto flex max-w-[1240px] items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <Link href="/" aria-label="Quicklee home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--wl-mint)]"><Lockup height={30} still tone="dark" /></Link>
        <Link href="/login" className="wl-nav-link">Sign in</Link>
      </header>

      <main className="relative z-10 mx-auto flex max-w-[1240px] flex-col items-center px-5 pb-24 pt-14 text-center sm:px-8 sm:pt-20 lg:pt-24">
        <motion.div {...reveal(0)} className="flex items-center gap-3">
          <Lee mood="hello" size={56} still={!!spot} />
        </motion.div>

        <motion.p {...reveal(1)} className="wl-eyebrow mt-5"><b>Early access</b><span className="wl-live" aria-hidden />Invites go out in waves</motion.p>

        <motion.h1 {...reveal(2)} className="wl-title mt-7 max-w-[13ch]">
          Run every client. <span className="wl-shine">Get paid in full.</span>
        </motion.h1>

        <motion.p {...reveal(3)} className="wl-sub mt-6 max-w-[58ch]">
          Quicklee is the calm workspace for freelancers and agencies in India: leads, projects, a client portal, documents and payments, from first hello to final invoice.
        </motion.p>

        <div className="mt-10 w-full max-w-[560px]">
          <AnimatePresence mode="wait" initial={false}>
            {spot ? (
              <Joined key="joined" spot={spot} onReset={reset} />
            ) : (
              <motion.div key="form" {...reveal(4)}>
                <div className="mb-4 flex justify-center">
                  <Segmented id="wl-kind" size="sm" value={kind} onChange={setKind}
                    items={[{ id: "freelancer", label: "I'm a freelancer" }, { id: "agency", label: "I run an agency" }]} />
                </div>
                <form id="wl-form" className="wl-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
                  <label htmlFor="wl-email" className="sr-only">Email address</label>
                  <input id="wl-email" className="wl-input" type="email" inputMode="email" autoComplete="email" required placeholder="you@studio.com"
                    value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
                    aria-invalid={!!error} aria-describedby={error ? "wl-error" : "wl-note"} />
                  {/* Honeypot: hidden from people and screen readers, filled by bots. */}
                  <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
                  <button type="submit" className="wl-btn" disabled={busy}>
                    {busy ? <><span className="wl-spin" aria-hidden /><span>Saving your spot</span></> : <>Join the waitlist <ArrowRight className="wl-arrow h-[18px] w-[18px]" /></>}
                  </button>
                </form>
                <div className="mt-4 min-h-[22px] text-[13px]">
                  {error
                    ? <p id="wl-error" role="alert" className="text-[oklch(0.8_0.15_25)]">{error}</p>
                    : <p id="wl-note" className="text-[oklch(0.72_0.01_150)]">Free to join. We'll only email you about your invite.</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.div {...reveal(5)} className="mt-6 flex items-center gap-3 text-[14px] text-[oklch(0.82_0.01_150)]">
          <div className="wl-faces" aria-hidden>
            {[["A", "#e2ff7a"], ["R", "#7cf5b0"], ["M", "#ffd59e"], ["S", "#b8e1ff"]].map(([l, c]) => <span key={l} style={{ background: c }}>{l}</span>)}
          </div>
          {count != null && count >= SHOW_COUNT_FROM
            ? <span><b className="font-semibold text-white [font-feature-settings:'tnum']">{count.toLocaleString("en-IN")}</b> freelancers and studios already in line</span>
            : <span>Be one of the first in line</span>}
        </motion.div>

        <section aria-labelledby="wl-why" className="mt-28 w-full sm:mt-36">
          <motion.h2 id="wl-why" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.6, ease: REVEAL_EASE }}
            className="mx-auto max-w-[20ch] text-[clamp(30px,4vw,52px)] font-semibold leading-[1.05] tracking-[-0.04em]">
            From first hello to <span className="bg-[linear-gradient(90deg,var(--wl-spark),var(--wl-mint))] bg-clip-text text-transparent">money in the bank.</span>
          </motion.h2>
          <ul className="mt-12 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <motion.li key={f.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.55, ease: REVEAL_EASE, delay: i * 0.06 }} className="wl-feature">
                <GlossIcon name={f.icon} />
                <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.01em]">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.5] text-[oklch(0.78_0.01_150)]">{f.body}</p>
              </motion.li>
            ))}
          </ul>
        </section>

        <section aria-label="Join" className="mt-24 flex w-full flex-col items-center sm:mt-32">
          <p className="text-[clamp(24px,3vw,36px)] font-semibold tracking-[-0.03em]">Your clients are waiting. So are your invoices.</p>
          <button type="button" className="wl-btn mt-7"
            onClick={() => { scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => document.getElementById("wl-email")?.focus({ preventScroll: true }), 450); }}>
            {spot ? `You're #${spot.place.toLocaleString("en-IN")} in line` : "Get early access"} <ArrowRight className="wl-arrow h-[18px] w-[18px]" />
          </button>
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-5 pb-10 text-[13px] text-[oklch(0.65_0.01_150)] sm:flex-row sm:px-8">
        <span>© {new Date().getFullYear()} Quicklee. Made in India for people who make things.</span>
        <Link href="/login" className="hover:text-white">Already have an account? Sign in</Link>
      </footer>
    </div>
  );
}

/* ---------- After joining ---------- */
function Joined({ spot, onReset }: { spot: Spot; onReset: () => void }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const link = `${origin}/waitlist?ref=${spot.code}`;
  const message = `I just joined the Quicklee waitlist, the workspace that gets freelancers paid in full. Skip ahead with my invite: ${link}`;

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: "Quicklee", text: message }); } catch { /* cancelled */ } }
    else window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  }

  return (
    <motion.div {...reveal(0)} className="wl-card relative overflow-visible px-6 pb-7 pt-8 sm:px-8" role="status" aria-live="polite">
      {!spot.existing && <Confetti />}
      <Lee mood={spot.existing ? "done" : "celebrate"} size={64} className="mx-auto block" />
      <p className="mt-4 text-[13px] font-medium uppercase tracking-[0.1em] text-[oklch(0.85_0.1_135)]">{spot.existing ? "You're already on the list" : "You're in"}</p>
      <p className="mt-2 text-[clamp(44px,7vw,64px)] font-semibold leading-none tracking-[-0.05em] [font-feature-settings:'tnum']">
        #{spot.place.toLocaleString("en-IN")}
      </p>
      <p className="mt-2 text-[15px] text-[oklch(0.85_0.01_150)]">in line{spot.total > 1 ? ` of ${spot.total.toLocaleString("en-IN")}` : ""}</p>
      <p className="mx-auto mt-4 max-w-[40ch] text-[14px] leading-[1.5] text-[oklch(0.74_0.01_150)]">
        Each friend who joins with your link moves you up 3 places.{spot.referrals > 0 ? ` ${spot.referrals} ${spot.referrals === 1 ? "has" : "have"} joined so far.` : ""}
      </p>

      <div className="mt-6 flex items-center gap-2 rounded-full bg-[oklch(0_0_0/0.3)] p-1.5 pl-4 shadow-[inset_0_0_0_1px_oklch(1_0_0/0.08)]">
        <span className="wl-code min-w-0 flex-1 truncate text-left">{link.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={copy} className="wl-ghost h-10 px-4" aria-label="Copy your invite link">
          {copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy</>}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={share} className="wl-btn h-11 px-5 text-[14px]"><Share2 className="h-4 w-4" /> Share invite</button>
        <a className="wl-ghost" target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`}>Post on X</a>
      </div>
      <button type="button" onClick={onReset} className="mt-5 text-[13px] text-[oklch(0.68_0.01_150)] underline-offset-4 hover:text-white hover:underline">Use a different email</button>
    </motion.div>
  );
}

function Confetti() {
  const colors = ["#e2ff7a", "#7cf5b0", "#7fd65c", "#ffffff", "#0e9f6e"];
  return (
    <div aria-hidden className="wl-confetti pointer-events-none absolute inset-0">
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2, r = 140 + (i % 4) * 40;
        return <i key={i} style={{ background: colors[i % colors.length], "--x": `${Math.round(Math.cos(a) * r)}px`, "--y": `${Math.round(Math.sin(a) * r - 40)}px`, "--dl": `${(i % 5) * 0.03}s` } as CSSProperties} />;
      })}
    </div>
  );
}

/* ---------- Background: aurora, running floor, speed streaks and the floating product scene ---------- */
function Stage() {
  return (
    <div aria-hidden className="wl-stage">
      <div className="wl-aurora a1" /><div className="wl-aurora a2" /><div className="wl-aurora a3" />
      <div className="wl-spot" />
      <div className="wl-floor" />
      {[18, 34, 52, 71, 86].map((top, i) => <span key={top} className="wl-streak" style={{ top: `${top}%`, animationDelay: `${i * 1.35}s` }} />)}
      <div className="wl-vignette" />
      <div className="wl-grain" />
    </div>
  );
}

function Float({ className, d, t, delay, r, children }: { className: string; d: number; t: number; delay: number; r: number; children: ReactNode }) {
  return (
    <div className={`wl-float ${className}`} style={{ "--d": d } as CSSProperties}>
      <div className="wl-card" style={{ "--t": `${t}s`, "--delay": `${delay}s`, "--r": `${r}deg` } as CSSProperties}>{children}</div>
    </div>
  );
}

function Scene() {
  return (
    <div className="wl-scene">
      <Float className="left-[4%] top-[19%] hidden lg:block" d={-28} t={8} delay={0} r={-4}>
        <div className="flex items-center gap-3">
          <span className="wl-tick"><Check className="h-[18px] w-[18px]" strokeWidth={3} /></span>
          <div className="text-left">
            <p className="text-[12px] text-[oklch(0.8_0.01_150)]">Invoice #1042 · Paid</p>
            <p className="text-[22px] font-semibold tracking-[-0.03em] [font-feature-settings:'tnum']">{inr(48000)}</p>
          </div>
        </div>
      </Float>

      <Float className="left-[7%] top-[60%] hidden lg:block" d={-44} t={10} delay={1.2} r={3}>
        <div className="flex items-center gap-3">
          <div className="wl-ring" />
          <div className="text-left">
            <p className="text-[14px] font-semibold">Asha Foods</p>
            <p className="text-[12px] text-[oklch(0.8_0.01_150)]">3 of 4 milestones paid</p>
          </div>
        </div>
      </Float>

      <Float className="right-[5%] top-[16%] hidden lg:block" d={32} t={9} delay={0.6} r={4}>
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#ffd59e] text-[14px] font-semibold text-[#3a2200] shadow-[inset_0_1px_0_oklch(1_0_0/0.6)]">R</span>
          <div className="text-left">
            <p className="text-[14px] font-semibold">Homepage v3 approved</p>
            <p className="text-[12px] text-[oklch(0.8_0.01_150)]">Rohan · client portal · just now</p>
          </div>
        </div>
      </Float>

      <Float className="right-[7%] top-[57%] hidden lg:block" d={46} t={11} delay={1.8} r={-3}>
        <div className="text-left">
          <p className="text-[12px] text-[oklch(0.8_0.01_150)]">Collected this month</p>
          <div className="mt-1 flex items-end gap-4">
            <p className="text-[24px] font-semibold tracking-[-0.03em] [font-feature-settings:'tnum']">₹2.4L</p>
            <div className="wl-bars">{[50, 68, 44, 82, 100].map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.25}s` }} />)}</div>
          </div>
          <p className="mt-1 text-[12px] font-medium text-[var(--wl-mint)]">↑ 32% vs last month</p>
        </div>
      </Float>

      <Float className="left-[3%] top-[41%] hidden min-[1360px]:block" d={-60} t={7} delay={0.3} r={-2}>
        <p className="flex items-center gap-2 text-[13px] font-medium"><span className="h-2 w-2 rounded-full bg-[var(--wl-spark)]" />Reminder sent · UPI link attached</p>
      </Float>

      <Float className="right-[3%] top-[39%] hidden min-[1360px]:block" d={58} t={8.5} delay={2.4} r={2}>
        <p className="flex items-center gap-2 text-[13px] font-medium"><span className="h-2 w-2 rounded-full bg-[var(--wl-mint)]" />Contract e-signed by Meera</p>
      </Float>
    </div>
  );
}
