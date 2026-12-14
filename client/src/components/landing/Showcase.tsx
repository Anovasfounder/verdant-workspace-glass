"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { Check, ChevronsRight, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { SectionHead } from "./kit";

/*
 * "Watch it work": a scripted, self-running product demo. Everything sits on a fixed
 * 1120 × 660 stage (scaled to fit), so the two cursors can aim at known coordinates.
 * One clock (t, in ms) drives the whole scene; each part only derives its look from t.
 */

const W = 1120, H = 660, LOOP = 15000;
const STEPS = [
  { label: "Create", at: 0 },
  { label: "Send", at: 4700 },
  { label: "Pay", at: 6500 },
  { label: "Paid", at: 9200 },
] as const;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const typed = (s: string, t: number, a: number, b: number) => s.slice(0, Math.round(s.length * seg(t, a, b)));

type Key = [t: number, x: number, y: number];
function along(keys: Key[], t: number) {
  if (t <= keys[0]![0]) return { x: keys[0]![1], y: keys[0]![2] };
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i]!, [t0, x0, y0] = keys[i - 1]!;
    if (t <= t1) { const k = ease(seg(t, t0, t1)); return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k }; }
  }
  const last = keys[keys.length - 1]!;
  return { x: last[1], y: last[2] };
}

// Riya (the freelancer) works the dashboard; Asha (the client) pays on her phone.
const RIYA: Key[] = [[0, 640, 610], [600, 640, 610], [1600, 695, 348], [1900, 695, 348], [2300, 640, 196], [4800, 640, 196], [5600, 612, 572], [9800, 612, 572], [10800, 430, 250]];
const ASHA: Key[] = [[0, 1010, 640], [6600, 1010, 640], [7600, 913, 459], [7900, 913, 459], [9100, 1049, 459], [9500, 1049, 459], [10400, 1000, 600]];
const CLICKS: { at: number; who: "riya" | "asha" }[] = [{ at: 1700, who: "riya" }, { at: 5700, who: "riya" }, { at: 7800, who: "asha" }];

/** A modern multiplayer cursor: a rounded pointer in the person's colour with a squared name tag. It squishes on press. */
function Cursor({ x, y, name, tone, show, click, down }: { x: number; y: number; name: string; tone: string; show: boolean; click: number | null; down: boolean }) {
  return (
    <div className="ql-cursor pointer-events-none absolute left-0 top-0 z-30 transition-opacity duration-300" data-down={down}
      style={{ transform: `translate3d(${x}px,${y}px,0)`, opacity: show ? 1 : 0, ["--c" as string]: tone }}>
      {click !== null && <span key={click} className="ql-click" />}
      <svg width="26" height="26" viewBox="0 0 24 24" className="ql-cursor-arrow -ml-[5px] -mt-[3px] drop-shadow-[0_4px_8px_rgb(0_0_0/0.35)]">
        <path d="M5.5 3.2c0-.9 1-1.4 1.7-.8l13.4 11.1c.7.6.3 1.8-.7 1.8h-5.6c-.5 0-.9.2-1.2.6l-3.6 4.6c-.6.8-1.9.4-1.9-.6L5.5 3.2z" fill={tone} stroke="#0b1a12" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className="ql-cursor-tag absolute left-[18px] top-[20px] flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[7px] pl-1.5 pr-2 text-[12px] font-semibold text-[#0b1a12] shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_0_0_1px_rgb(11_26_18/0.25),0_8px_16px_-8px_rgb(0_0_0/0.55)]" style={{ background: tone }}>
        <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#0b1a12] text-[9px] font-bold text-white">{name[0]}</span>{name}
      </span>
    </div>
  );
}

const DOCK: GlossName[] = ["home", "folder", "analytics", "chat", "documents", "wallet"];

function Stage({ t }: { t: number }) {
  const panel = t >= 1800 && t < 9600;
  const sent = t >= 5800;
  const paid = t >= 9200;
  const field = t >= 2200 && t < 3000 ? 0 : t >= 3100 && t < 3900 ? 1 : t >= 4000 && t < 4500 ? 2 : -1;
  const totals = t >= 4600;
  const collected = 124000 + 56640 * ease(seg(t, 9800, 11000));
  const due = paid ? 56640 * (1 - ease(seg(t, 9800, 11000))) : sent ? 56640 : 0;
  const knob = 136 * ease(seg(t, 7900, 9100));
  const pressed = t >= 7800 && t < 9200;
  const notif = t >= 6300 && t < 8200;
  const invoice = t >= 6800;
  const riya = along(RIYA, t), asha = along(ASHA, t);
  const click = (who: "riya" | "asha") => { const c = CLICKS.find((c) => c.who === who && t >= c.at && t < c.at + 550); return c ? c.at : null; };
  const fade = 1 - seg(t, 13600, 14400) + seg(t, 14600, 15000);

  return (
    <div className="ql-stage text-[var(--l-ink)]" style={{ opacity: Math.min(1, fade) }}>
      {/* ---------- The dashboard window ---------- */}
      <div className="ql-win absolute left-0 top-[30px] h-[600px] w-[820px] overflow-hidden rounded-[26px]">
        <div className="flex h-10 items-center gap-2 border-b border-black/[0.06] night:border-white/[0.08] bg-white/70 px-4 night:bg-white/[0.03]">
          <i className="h-3 w-3 rounded-full bg-[#ff5f57]" /><i className="h-3 w-3 rounded-full bg-[#febc2e]" /><i className="h-3 w-3 rounded-full bg-[#28c840]" />
          <span className="mx-auto pr-12 text-[12px] font-medium text-black/45 night:text-white/45">Quicklee · Home</span>
        </div>
        <div className="absolute left-[14px] top-[56px] flex w-[60px] flex-col items-center gap-3 rounded-[22px] bg-white/80 night:bg-white/[0.05] py-3 shadow-[0_0_0_1px_rgb(13_18_16/0.06),0_10px_24px_-14px_rgb(13_18_16/0.3)]">
          {DOCK.map((d, i) => (
            <span key={d} className={`grid h-10 w-10 place-items-center rounded-[11px] ${i === 0 ? "bg-[#0d1210] night:bg-white/[0.16] ql-dk" : "bg-white night:bg-white/[0.05] shadow-[0_0_0_1px_rgb(13_18_16/0.06)]"}`}>
              <GlossIcon name={d} className="!h-7 !w-7" />
            </span>
          ))}
        </div>

        <div className="absolute left-[100px] top-[62px]">
          <p className="text-[26px] font-semibold tracking-[-0.035em]">Good morning, Riya</p>
          <p className="mt-0.5 text-[14px] text-black/50 night:text-white/50">{paid ? "All clear. Nice work." : "2 things need you today"}</p>
        </div>

        {[["Collected this month", rupees(collected), "text-[var(--l-green)]"], ["Due from clients", rupees(due), ""], ["Active projects", "4", ""]].map(([label, value, cls], i) => (
          <div key={label} className="ql-card absolute top-[136px] h-[108px] w-[222px] rounded-[20px] p-4" style={{ left: 100 + i * 234 }}>
            <p className="text-[13px] text-black/50 night:text-white/50">{label}</p>
            <p className={`ql-num mt-3 text-[30px] font-semibold tracking-[-0.04em] ${cls}`}>{value}</p>
          </div>
        ))}

        <div className="ql-card absolute left-[100px] top-[262px] flex h-[112px] w-[690px] items-center gap-4 rounded-[20px] px-5">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#fdeede] night:bg-[#f0914f]/20 text-[15px] font-semibold text-[#b8561d] night:text-[#ffb98a]">AF</span>
          <div className="flex-1">
            <p className="text-[16px] font-semibold tracking-[-0.02em]">Asha Foods · Website v2</p>
            <p className="mt-0.5 text-[14px] text-black/50 night:text-white/50">{paid ? "Paid in full. Receipt sent." : sent ? "Invoice sent. Waiting for payment." : "Approved yesterday. Send the invoice."}</p>
          </div>
          <span className={`ql-ink h-11 w-[150px] text-[14px] transition-transform duration-150 ${t >= 1650 && t < 1800 ? "scale-95" : ""}`}>
            {paid ? <><Check className="h-4 w-4" /> Paid</> : sent ? "Sent" : "Create invoice"}
          </span>
        </div>

        <div className="ql-card absolute left-[100px] top-[388px] flex h-[92px] w-[690px] items-center gap-4 rounded-[20px] px-5">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#efe8fd] night:bg-[#9b7cf0]/20 text-[15px] font-semibold text-[#6a43c9] night:text-[#c3acff]">KS</span>
          <div className="flex-1">
            <p className="text-[16px] font-semibold tracking-[-0.02em]">Kavya Studio · Brand refresh</p>
            <div className="mt-2.5 h-1.5 w-[360px] overflow-hidden rounded-full bg-black/[0.07] night:bg-white/[0.1]"><div className="h-full w-[60%] rounded-full bg-[var(--l-green)]" /></div>
          </div>
          <span className="text-[13px] font-medium text-black/50 night:text-white/50">Stage 3 of 5</span>
        </div>

        {/* The invoice tool slides in over the dashboard. */}
        <div className="ql-card absolute left-[420px] top-[52px] h-[536px] w-[384px] rounded-[22px] p-[22px] shadow-[0_0_0_1px_rgb(13_18_16/0.08),0_30px_60px_-24px_rgb(13_18_16/0.45)] transition-[transform,opacity] duration-500"
          style={{ transform: panel ? "translateX(0)" : "translateX(420px)", opacity: panel ? 1 : 0, transitionTimingFunction: "cubic-bezier(0.22,1,0.36,1)" }}>
          <div className="flex items-baseline justify-between">
            <p className="text-[19px] font-semibold tracking-[-0.03em]">New invoice</p>
            <p className="text-[12px] font-medium text-black/40 night:text-white/40">INV-0142</p>
          </div>
          {[["Client", typed("Asha Foods", t, 2200, 2900)], ["Item", typed("Website redesign · v2", t, 3100, 3850)], ["Amount", t >= 4000 ? `₹ ${typed("48,000", t, 4000, 4450)}` : ""]].map(([label, value], i) => (
            <div key={label} className={i === 0 ? "mt-6" : "mt-[14px]"}>
              <p className="mb-1.5 text-[12px] font-medium text-black/50 night:text-white/50">{label}</p>
              <div className="ql-field flex h-[42px] items-center rounded-[10px] px-3 text-[15px]" data-on={field === i}>
                {value}{field === i && <span className="ql-caret !h-[1.05em]" />}
              </div>
            </div>
          ))}
          <div className="mt-5 space-y-2 text-[14px] transition-opacity duration-300" style={{ opacity: totals ? 1 : 0.25 }}>
            <p className="flex justify-between text-black/55 night:text-white/55"><span>Subtotal</span><span className="ql-num">{totals ? "₹48,000" : "—"}</span></p>
            <p className="flex justify-between text-black/55 night:text-white/55"><span>GST 18%</span><span className="ql-num">{totals ? "₹8,640" : "—"}</span></p>
            <div className="h-px bg-black/[0.07] night:bg-white/[0.1]" />
            <p className="flex items-baseline justify-between pt-1 text-[15px] font-semibold"><span>Total</span><span className="ql-num text-[22px] tracking-[-0.03em]">{totals ? "₹56,640" : "—"}</span></p>
          </div>
          <span className={`absolute inset-x-[22px] bottom-[22px] flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-white transition-[transform,background-color] duration-200 ${sent ? "bg-[var(--l-green)]" : "bg-[#0d1210] night:bg-[#eef2ef] night:text-[#0d1210]"} ${t >= 5650 && t < 5800 ? "scale-95" : ""}`}>
            {sent ? <><Check className="h-4 w-4" /> Sent on WhatsApp</> : <><MessageCircle className="h-4 w-4" /> Send on WhatsApp</>}
          </span>
        </div>

        <AnimatePresence>
          {paid && t >= 9800 && t < 13400 && (
            <motion.div key="toast" initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="absolute left-[275px] top-[516px] flex h-[52px] w-[340px] items-center gap-3 rounded-full bg-[#0d1210] night:bg-[#2a322e] pl-3 pr-5 text-white shadow-[0_16px_30px_-12px_rgb(0_0_0/0.5)]">
              <Lee mood="celebrate" size={30} flat />
              <span className="text-[14px] font-medium">Asha Foods paid <b className="ql-num font-semibold text-[var(--l-spark)]">₹56,640</b></span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- The client's phone ---------- */}
      <div className="ql-phone absolute left-[850px] top-[40px] h-[580px] w-[262px] rounded-[46px] p-2">
        <div className="relative h-full overflow-hidden rounded-[38px] bg-[#f4f5f1] night:bg-[#0f1311]">
          <div className="flex h-9 items-center justify-between px-6 pt-1 text-[12px] font-semibold"><span>9:41</span><span className="h-[18px] w-16 rounded-full bg-black" /><span className="w-7" /></div>
          <div className="mt-3 flex items-center gap-2.5 px-4">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0d1210] night:bg-white/[0.12] text-[14px] font-semibold text-white">R</span>
            <div><p className="text-[14px] font-semibold leading-tight">Riya Design</p><p className="text-[11px] text-black/45 night:text-white/45">Your project portal</p></div>
          </div>

          <div className="ql-card mx-3 mt-4 rounded-[18px] p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-black/40 night:text-white/40">Website v2</p>
            <p className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold"><Check className="h-4 w-4 text-[var(--l-green)]" /> You approved it</p>
          </div>

          <div className="ql-card absolute inset-x-3 top-[200px] rounded-[22px] p-4 transition-[transform,opacity] duration-500"
            style={{ transform: invoice ? "translateY(0)" : "translateY(24px)", opacity: invoice ? 1 : 0, transitionTimingFunction: "cubic-bezier(0.22,1,0.36,1)" }}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-black/40 night:text-white/40">Invoice INV-0142</p>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${paid ? "bg-[#dff6ee] text-[#0d7d5a] night:bg-[#2fc48b]/20 night:text-[#7ee2b6]" : "bg-[#fdeede] night:bg-[#f0914f]/20 text-[#b8561d] night:text-[#ffb98a]"}`}>{paid ? "Paid" : "Due today"}</span>
            </div>
            <p className="ql-num mt-3 text-[34px] font-semibold tracking-[-0.045em]">₹56,640</p>
            <p className="text-[13px] text-black/50 night:text-white/50">Website redesign · v2 · incl. GST</p>
            <p className="mt-2 text-[12px] text-black/40 night:text-white/40">{paid ? "Receipt sent to your email" : "UPI · Bank transfer"}</p>
            <div className={`relative mt-[58px] h-[54px] overflow-hidden rounded-full transition-colors duration-300 ${paid ? "bg-[var(--l-green)]" : "bg-[#0d1210] night:bg-white/[0.1]"}`}>
              <span className="absolute inset-0 grid place-items-center text-[14px] font-semibold text-white/80">
                {paid ? <span className="flex items-center gap-1.5 text-white"><Check className="h-4 w-4" /> Paid</span> : <span className="flex items-center gap-1 pl-8">Slide to pay <ChevronsRight className="h-4 w-4 opacity-60" /></span>}
              </span>
              {!paid && (
                <span className={`absolute left-1 top-1 grid h-[46px] w-[46px] place-items-center rounded-full bg-white text-[#0d1210] shadow-md transition-[scale] duration-150 ${pressed ? "scale-95" : ""}`}
                  style={{ transform: `translateX(${knob}px)` }}>
                  <ChevronsRight className="h-5 w-5" />
                </span>
              )}
            </div>
          </div>

          <div className="absolute inset-x-2 top-2 rounded-[22px] bg-[#1b211e]/90 px-3.5 py-3 text-white shadow-lg backdrop-blur transition-[transform,opacity] duration-500"
            style={{ transform: notif ? "translateY(0)" : "translateY(-120%)", opacity: notif ? 1 : 0, transitionTimingFunction: "cubic-bezier(0.22,1,0.36,1)" }}>
            <p className="text-[11px] font-medium text-white/50">WhatsApp · now</p>
            <p className="mt-0.5 text-[13px] font-semibold leading-snug">Riya Design sent an invoice for ₹56,640</p>
          </div>
        </div>
      </div>

      <Cursor x={riya.x} y={riya.y} name="Riya" tone="#e2ff7a" show click={click("riya")} down={CLICKS.some((c) => c.who === "riya" && t >= c.at - 120 && t < c.at + 140)} />
      <Cursor x={asha.x} y={asha.y} name="Asha · client" tone="#d9ccff" show={t >= 6500 && t < 12000} click={click("asha")} down={t >= 7700 && t < 9150} />
    </div>
  );
}

export function Showcase() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { margin: "-20% 0px" });
  const reduce = useReducedMotion();
  const [boxW, setBoxW] = useState(1200);
  const [t, setT] = useState(0);
  useEffect(() => { if (reduce) setT(10500); }, [reduce]);
  const start = useRef<number | null>(null);
  const jump = useRef<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || reduce) return;
    let raf = 0, now = 0;
    const tick = (ms: number) => {
      if (jump.current !== null) { start.current = ms - jump.current; jump.current = null; }
      if (start.current === null) start.current = ms - now;
      now = (ms - start.current) % LOOP;
      setT(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); start.current = null; jump.current = now; };
  }, [inView, reduce]);

  // Phones: zoom in and let a camera follow the action (laptop → phone → the money landing).
  const narrow = boxW < 900;
  const zoom = narrow ? Math.min(1, boxW / 600) : Math.min(1.1, boxW / W);
  const focus = t < 6000 ? 600 : t < 9700 ? 980 : 430;
  const camX = narrow ? Math.max(boxW - W * zoom, Math.min(0, boxW / 2 - focus * zoom)) : (boxW - W * zoom) / 2;

  const step = STEPS.reduce((acc, s, i) => (t >= s.at ? i : acc), 0);

  return (
    <div id="watch" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Watch it work" title="Invoice sent." accent="Paid in a minute." lead="Send it on WhatsApp. Your client pays from their portal." className="mx-auto" />

      <div ref={box} className="relative mx-auto mt-12 w-full max-w-[1240px] overflow-hidden" style={{ height: H * zoom }}>
        <div className="absolute left-0 top-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]" style={{ width: W, height: H, transform: `translateX(${camX}px) scale(${zoom})`, transformOrigin: "0 0" }}>
          <Stage t={t} />
        </div>
      </div>

      <div className="ql-steps mx-auto mt-8 flex max-w-[640px] gap-2 rounded-full bg-white/[0.06] p-1.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" role="group" aria-label="Demo steps">
        {STEPS.map((s, i) => {
          const end = STEPS[i + 1]?.at ?? 13600;
          const fill = i < step ? 1 : i === step ? seg(t, s.at, end) : 0;
          return (
            <button key={s.label} type="button" aria-current={i === step ? "step" : undefined} onClick={() => { jump.current = s.at; setT(s.at); }}
              className="relative flex h-10 flex-1 items-center justify-center overflow-hidden rounded-full text-[13px] font-medium text-white/55 transition-colors hover:text-white sm:text-sm">
              <span aria-hidden className="absolute inset-y-0 left-0 rounded-full bg-white/[0.1]" style={{ width: `${fill * 100}%` }} />
              <span className="relative"><span className="mr-1.5 opacity-50">{i + 1}</span>{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
