import { motion, useReducedMotion } from "framer-motion";
import { useMemo } from "react";
import { planOf } from "@/data/billing";
import type { Cycle } from "@/data/pricing";

/**
 * The workspace's plan as a pass: a ticket with a perforated stub, a barcode and a member number.
 * Shown on Plan & billing (current plan), the "plan ended" screen (stamped Ended) and the end of the
 * agency setup. Each plan has its own colour; the barcode and number come from the workspace id, so
 * they stay the same for one workspace.
 */
const TONES: Record<string, { bg: string; glow: string }> = {
  starter: { bg: "linear-gradient(135deg, oklch(0.42 0.01 270), oklch(0.27 0.01 270))", glow: "oklch(0.7 0.02 270 / 0.5)" },
  pro: { bg: "linear-gradient(135deg, oklch(0.58 0.2 268), oklch(0.43 0.2 266))", glow: "oklch(0.72 0.16 268 / 0.55)" },
  "pro-plus": { bg: "linear-gradient(135deg, oklch(0.55 0.2 300), oklch(0.4 0.18 290))", glow: "oklch(0.72 0.16 300 / 0.55)" },
  studio: { bg: "linear-gradient(135deg, oklch(0.56 0.12 190), oklch(0.4 0.1 200))", glow: "oklch(0.75 0.1 190 / 0.5)" },
  agency: { bg: "linear-gradient(135deg, oklch(0.52 0.13 155), oklch(0.36 0.1 160))", glow: "oklch(0.75 0.12 155 / 0.5)" },
  scale: { bg: "linear-gradient(135deg, oklch(0.3 0.02 80), oklch(0.18 0.01 80))", glow: "oklch(0.8 0.12 85 / 0.45)" },
};

/** A plan's colours (the gift box uses them too). */
export const planTone = (plan: string) => TONES[plan] ?? TONES["pro"]!;

/** A short, stable code from any id: same workspace, same number. */
function codeOf(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-6);
}

function Barcode({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let h = 0;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const out: { y: number; h: number }[] = [];
    let y = 0;
    while (y < 92) {
      h = (h * 1103515245 + 12345) >>> 0;
      const w = 1 + (h % 3);
      if ((h >> 4) % 3 !== 0) out.push({ y, h: w });
      y += w + 1.4;
    }
    return out;
  }, [seed]);
  return (
    <svg viewBox="0 0 22 92" className="h-[92px] w-[22px]" aria-hidden>
      {bars.map((b, i) => <rect key={i} x="0" y={b.y} width="22" height={b.h} fill="currentColor" />)}
    </svg>
  );
}

const Spark = ({ className = "", size = 16 }: { className?: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
    <path d="M12 0c.8 6.4 4.8 10.6 12 12-7.2 1.4-11.2 5.6-12 12-.8-6.4-4.8-10.6-12-12C7.2 10.6 11.2 6.4 12 0Z" fill="currentColor" />
  </svg>
);

export function PlanPass({ plan, cycle, until, seed, ended, label, compact, gift }: {
  plan: string; cycle?: Cycle | null | undefined; until?: string | null | undefined; seed: string;
  /** Stamped "Ended" and greyed. */ ended?: boolean;
  /** The line under the name: "Active", "Free", "Ends in 4 days"… */ label?: string | undefined;
  compact?: boolean;
  /** Given, not bought (Admin → Gifts): says "Gift" where it would say Monthly or Yearly. */ gift?: boolean;
}) {
  const p = planOf(plan);
  const tone = TONES[p.id] ?? TONES["starter"]!;
  const code = codeOf(seed);
  const still = useReducedMotion();
  const stub = compact ? 70 : 92;
  const notch = `radial-gradient(circle at calc(100% - ${stub}px) 0, transparent 10px, #000 10.5px) top / 100% 51% no-repeat, radial-gradient(circle at calc(100% - ${stub}px) 100%, transparent 10px, #000 10.5px) bottom / 100% 51% no-repeat`;
  const date = until ? new Date(until).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;

  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 10, rotate: -1.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      whileHover={still ? {} : { rotate: -0.8, y: -2 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className="relative isolate select-none"
      style={{ filter: `drop-shadow(0 18px 28px ${ended ? "oklch(0 0 0 / 0.25)" : tone.glow})` }}
      aria-label={`Quicklee ${p.name} pass${ended ? ", ended" : ""}${date ? `, ${ended ? "ended" : "valid until"} ${date}` : ""}`}
      role="img"
    >
      <div className={`relative overflow-hidden rounded-[22px] text-white ${ended ? "grayscale-[0.85]" : ""}`} style={{ background: tone.bg, WebkitMask: notch, mask: notch }}>
        {/* Fine wave lines, like the security print on a ticket. */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]" preserveAspectRatio="none" viewBox="0 0 400 200" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M-10 ${40 + i * 9} C 80 ${10 + i * 9}, 160 ${90 + i * 9}, 250 ${45 + i * 9} S 380 ${20 + i * 9}, 420 ${60 + i * 9}`} fill="none" stroke="white" strokeWidth="0.6" />
          ))}
        </svg>
        <div className="pointer-events-none absolute -left-10 -top-16 h-48 w-48 rounded-full bg-white/15 blur-3xl" aria-hidden />

        <div className="relative flex">
          <div className={`min-w-0 flex-1 ${compact ? "p-4" : "p-5 sm:p-6"}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80">Quicklee</span>
              {label && <span className="rounded-full bg-white/18 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">{label}</span>}
            </div>
            <p className={`mt-3 font-semibold leading-[0.95] tracking-[-0.04em] ${compact ? "text-[34px]" : "text-[clamp(40px,3.2vw+14px,58px)]"}`}>
              {p.name} <span className="font-light italic tracking-[-0.02em] text-white/90">Pass</span>
            </p>
            <p className="mt-2 text-[13px] text-white/80">
              {p.id !== "starter" ? `${gift ? "Gift" : cycle === "yearly" ? "Yearly" : "Monthly"}${date ? ` · ${ended ? "ended" : "valid until"} ${date}` : ""}` : "Free for your first clients"}
            </p>
            <div className={`flex items-center gap-2.5 ${compact ? "mt-4" : "mt-6"}`}>
              <span className="h-6 w-6 rounded-[7px]" style={{ background: "conic-gradient(from 40deg, #a5f3fc, #c4b5fd, #f9a8d4, #fde68a, #a5f3fc)", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.5)" }} aria-hidden />
              <span className="font-mono text-[11px] tracking-[0.18em] text-white/85">MEMBER / NO. {code}</span>
            </div>
          </div>
          <div className="relative flex shrink-0 flex-col items-center justify-center gap-2 border-l-2 border-dashed border-white/35 text-white/90" style={{ width: stub }}>
            <Barcode seed={code} />
            <span className="font-mono text-[9px] tracking-[0.3em] text-white/70 [writing-mode:vertical-rl]">{p.id.toUpperCase()}</span>
          </div>
        </div>

        {!ended && <>
          <Spark className="absolute left-[54%] top-4 text-white/85" size={14} />
          <Spark className="absolute bottom-6 right-[136px] text-white/60" size={10} />
        </>}
      </div>

      {ended && (
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-[10px] border-[3px] border-destructive px-4 py-1 text-[22px] font-black uppercase tracking-[0.2em] text-destructive" style={{ background: "oklch(1 0 0 / 0.85)" }}>Ended</span>
      )}
      {!ended && !compact && <Spark className="absolute -right-2 -top-3 text-[oklch(0.85_0.15_85)]" size={26} />}
    </motion.div>
  );
}
