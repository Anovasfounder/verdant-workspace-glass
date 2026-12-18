"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Bell, Check, ChevronDown, Landmark, Mail, MessageCircle, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { SectionHead } from "./kit";

/*
 * "Watch it work": a scripted, self-running demo of the real invoice flow, drawn the way the app
 * looks in its dark theme (Home: stat tiles, "Needs your action"; the invoice side panel; the client
 * portal's Amount due card and "Pay with" sheet):
 *   Riya sends INV-0142 on WhatsApp → Asha opens her portal, pays by UPI and taps "I've paid" →
 *   Riya sees "Asha says it's paid", checks her bank and confirms → the receipt goes out.
 * Money goes straight to the studio's UPI or bank; Quicklee never holds it, so the studio confirms.
 * Everything sits on a fixed 1120 × 660 stage (scaled to fit) so the two cursors can aim at known
 * coordinates. One clock (t, in ms) drives the scene; each part only derives its look from t.
 */

const W = 1120, H = 660, LOOP = 15000;
const STEPS = [
  { label: "Send", at: 0 },
  { label: "Pay", at: 4300 },
  { label: "Confirm", at: 8700 },
  { label: "Paid", at: 10050 },
] as const;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const inr = (n: number) => Math.round(n).toLocaleString("en-IN");
const SPRING = "cubic-bezier(0.22,1,0.36,1)";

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

// Stage coordinates of what the cursors press. The window sits at (0, 30), the phone's screen at (858, 48).
const SEND = [748, 364] as const;      // "Send" on the first action row; later "Confirm" in the same place
const VIA = [655, 439] as const;       // "WhatsApp" in the invoice panel
const GO = [655, 494] as const;        // "Send invoice"
const PAY = [981, 444] as const;       // "Pay INV-0142" on the phone
const UPI = [981, 324] as const;       // "Pay with UPI" row in the sheet
const DONE = [981, 443] as const;      // "I've paid"

const RIYA: Key[] = [[0, 560, 520], [400, 560, 520], [1250, ...SEND], [1800, ...SEND], [2500, ...VIA], [2850, ...VIA], [3350, ...GO], [3900, ...GO], [4800, 470, 545], [8900, 470, 545], [9700, ...SEND], [10600, ...SEND], [11600, 420, 230]];
const ASHA: Key[] = [[0, 1040, 650], [5300, 1040, 650], [6000, ...PAY], [6500, ...PAY], [7000, ...UPI], [7600, ...UPI], [8050, ...DONE], [8800, ...DONE], [9500, 1040, 650]];
const CLICKS: { at: number; who: "riya" | "asha" }[] = [
  { at: 1400, who: "riya" }, { at: 2650, who: "riya" }, { at: 3500, who: "riya" }, { at: 9900, who: "riya" },
  { at: 6150, who: "asha" }, { at: 7150, who: "asha" }, { at: 8200, who: "asha" },
];

/** A multiplayer cursor: a rounded pointer in the person's colour with a squared name tag. It squishes on press. */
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

/** The Home stat tile: number, icon, label and a sparkline, tinted like the app's dark theme. */
function Stat({ x, tint, icon, value, prefix, label, note, trend }: { x: number; tint: "mint" | "lime" | "peach" | "rose"; icon: GlossName; value: string; prefix?: string; label: string; note: string; trend: number[] }) {
  const max = Math.max(...trend), min = Math.min(...trend);
  const pts = trend.map((d, i) => `${i ? "L" : "M"}${((i / (trend.length - 1)) * 200).toFixed(1)},${(50 - ((d - min) / (max - min || 1)) * 40).toFixed(1)}`).join(" ");
  return (
    <div className={`ql-stat ql-stat-${tint} absolute top-[160px] h-[104px] w-[147px] overflow-hidden rounded-[20px] p-3`} style={{ left: x }}>
      <svg viewBox="0 0 200 56" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[44%] w-full">
        <path d={`${pts} L200,56 L0,56 Z`} fill={`var(--st-${tint})`} opacity="0.22" />
        <path d={pts} fill="none" stroke={`var(--st-${tint})`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative flex items-start justify-between">
        <p className="ql-num text-[21px] font-semibold leading-none tracking-[-0.04em]">{prefix && <span className="mr-0.5 align-top text-[0.5em] text-white/50">{prefix}</span>}{value}</p>
        <GlossIcon name={icon} className="!h-[22px] !w-[22px]" />
      </div>
      <p className="relative mt-2.5 text-[11px] font-medium text-white/85">{label}</p>
      <p className="relative text-[9.5px] text-white/45">{note}</p>
    </div>
  );
}

const NAV: [GlossName, string][] = [["home", "Home"], ["folder", "Projects"], ["analytics", "Leads"], ["chat", "Chats"], ["briefcase", "Clients"], ["documents", "Documents"], ["wallet", "Money"], ["users", "Team"]];

function Stage({ t }: { t: number }) {
  // The studio's side
  const panel = t >= 1600 && t < 3800;
  const whatsapp = t >= 2700;
  const sent = t >= 3600;
  const claimed = t >= 8600;
  const confirmed = t >= 10050;
  const count = ease(seg(t, 10100, 11300));
  const collected = 124000 + 56640 * count;
  const outstanding = confirmed ? 56640 * (1 - count) : sent ? 56640 : 0;
  // The client's side
  const notif = t >= 4300 && t < 5800;
  const due = t >= 4700;
  const sheet = t >= 6300 && t < 8650;
  const opened = t >= 7200;
  const said = t >= 8300;
  const paid = t >= 10300;

  const riya = along(RIYA, t), asha = along(ASHA, t);
  const click = (who: "riya" | "asha") => { const c = CLICKS.find((c) => c.who === who && t >= c.at && t < c.at + 550); return c ? c.at : null; };
  const down = (who: "riya" | "asha") => CLICKS.some((c) => c.who === who && t >= c.at - 120 && t < c.at + 140);
  const press = (at: number) => (t >= at - 60 && t < at + 120 ? "scale-95" : "");
  const fade = 1 - seg(t, 13600, 14400) + seg(t, 14600, 15000);
  const latest = confirmed ? <>Latest: Asha Foods paid ₹56,640. <b className="font-semibold text-white">1 thing</b> needs you today.</>
    : claimed ? <>Latest: Asha says INV-0142 is paid. <b className="font-semibold text-white">2 things</b> need you today.</>
    : sent ? <>Latest: INV-0142 sent to Asha. <b className="font-semibold text-white">1 thing</b> needs you today.</>
    : <>Latest: Asha approved Website v2. <b className="font-semibold text-white">2 things</b> need you today.</>;

  return (
    <div className="ql-stage ql-app ql-dk" style={{ opacity: Math.min(1, fade) }}>
      {/* ---------- Riya's dashboard ---------- */}
      <div className="ql-app-win absolute left-0 top-[30px] h-[600px] w-[820px] overflow-hidden rounded-[24px]">
        <div className="flex h-[34px] items-center gap-[7px] px-3.5">
          <i className="h-[11px] w-[11px] rounded-full bg-[#ff5f57]" /><i className="h-[11px] w-[11px] rounded-full bg-[#febc2e]" /><i className="h-[11px] w-[11px] rounded-full bg-[#28c840]" />
          <span className="mx-auto -translate-x-6 rounded-full bg-white/[0.06] px-14 py-[3px] text-[11px] font-medium text-white/45">quicklee.pro</span>
        </div>

        <aside className="ql-app-pane absolute bottom-[10px] left-[10px] top-[44px] w-[160px] rounded-[18px] px-2 py-3">
          <p className="flex items-center gap-1.5 px-2 pb-3 text-[15px] font-semibold tracking-[-0.02em] text-[var(--l-mint)]"><Lee size={22} flat />quicklee</p>
          {NAV.map(([icon, label], i) => (
            <span key={label} className={`flex h-[34px] items-center gap-2.5 rounded-[11px] px-2 text-[12.5px] ${i === 0 ? "bg-white/[0.09] font-medium text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]" : "text-white/70"}`}>
              <GlossIcon name={icon} className="!h-[20px] !w-[20px]" />{label}
            </span>
          ))}
        </aside>

        <div className="absolute left-[184px] top-[48px] w-[560px]">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.14em] text-white/45">Riya Design · Freelancer</p>
          <p className="mt-1.5 text-[26px] font-semibold leading-[1.05] tracking-[-0.035em]">Good morning,<br /><span className="sky-type">Riya.</span></p>
          <p className="mt-2 text-[12px] text-white/55">{latest}</p>
        </div>

        <Stat x={184} tint="mint" icon="users" value="4" label="Active clients" note="1 new this month" trend={[2, 3, 2, 4, 3, 4]} />
        <Stat x={341} tint="lime" icon="wallet" prefix="₹" value={inr(collected)} label="Collected" note="This month" trend={[3, 4, 3, 5, 6, confirmed ? 6 + count * 2 : 6]} />
        <Stat x={498} tint="peach" icon="pulse" prefix="₹" value={inr(outstanding)} label="Outstanding" note={outstanding ? "1 invoice" : "Nothing due"} trend={[4, 2, 5, 3, 2, sent && !confirmed ? 5 : 1]} />
        <Stat x={655} tint="rose" icon="analytics" value="3" label="Open leads" note="1 new to reply to" trend={[1, 3, 2, 2, 4, 3]} />

        <div className="absolute left-[184px] top-[278px] flex w-[618px] items-center gap-2">
          <span className="text-[10px] text-white/40">01</span>
          <p className="text-[14px] font-semibold tracking-[-0.02em]">Needs your action <span className="font-normal text-white/45">2</span></p>
          <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
        </div>
        <div className="ql-app-glass absolute left-[184px] top-[302px] w-[618px] overflow-hidden rounded-[22px]">
          {/* Row 1 changes with the invoice: send it → with Asha → she says it's paid → confirmed. */}
          <div className="relative flex h-[64px] items-center gap-3 border-b border-white/[0.06] px-3.5">
            {confirmed ? <span className="ql-app-green grid h-[28px] w-[28px] shrink-0 place-items-center rounded-full"><Check className="h-4 w-4" strokeWidth={3} /></span> : <GlossIcon name="documents" className="!h-[28px] !w-[28px]" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10.5px] text-white/45">{confirmed ? "Money · INV-0142" : claimed ? "₹56,640 by UPI · today · check your bank or UPI app first" : sent ? "Lee · Asha Foods · sent by WhatsApp" : "Lee · Asha Foods · ₹56,640"}</p>
              <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{confirmed ? "Payment confirmed · receipt sent" : claimed ? "Asha says it's paid" : sent ? "INV-0142 is with Asha" : "Website v2 approved. Send INV-0142"}</p>
            </div>
            {!sent && <span className="ql-app-pill flex h-[30px] items-center gap-1.5 rounded-full px-3 text-[11.5px] text-white/75"><Bell className="h-3.5 w-3.5" />Later</span>}
            {!sent && <span className={`ql-app-green flex h-[30px] w-[84px] items-center justify-center gap-1 rounded-full text-[11.5px] font-semibold transition-transform ${press(1400)}`}><Check className="h-3.5 w-3.5" strokeWidth={3} />Send</span>}
            {sent && !claimed && <span className="rounded-full bg-[oklch(0.62_0.13_250/0.18)] px-2.5 py-1 text-[11px] font-medium text-[oklch(0.82_0.1_250)]">Waiting</span>}
            {claimed && !confirmed && <span className="ql-app-pill flex h-[30px] items-center rounded-full px-3 text-[11.5px] text-white/75">Not received</span>}
            {claimed && !confirmed && <span className={`ql-app-green flex h-[30px] w-[84px] items-center justify-center gap-1 rounded-full text-[11.5px] font-semibold transition-transform ${press(9900)}`}><Check className="h-3.5 w-3.5" strokeWidth={3} />Confirm</span>}
            {confirmed && <span className="ql-app-glass rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--l-mint)]">Paid</span>}
          </div>
          <div className="flex h-[64px] items-center gap-3 px-3.5">
            <GlossIcon name="documents" className="!h-[28px] !w-[28px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10.5px] text-white/45">Lee · Kavya Studio · not signed yet</p>
              <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">Kavya opened PRO-007 3×</p>
            </div>
            <span className="ql-app-pill flex h-[30px] items-center gap-1.5 rounded-full px-3 text-[11.5px] text-white/75"><Bell className="h-3.5 w-3.5" />Later</span>
            <span className="ql-app-green flex h-[30px] w-[84px] items-center justify-center gap-1 rounded-full text-[11.5px] font-semibold"><Check className="h-3.5 w-3.5" strokeWidth={3} />Nudge</span>
          </div>
        </div>

        <div className="absolute left-[184px] top-[450px] flex w-[618px] items-center gap-2">
          <span className="text-[10px] text-white/40">02</span>
          <p className="text-[14px] font-semibold tracking-[-0.02em]">Recent notifications</p>
          <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
        </div>
        <div className="absolute left-[184px] top-[474px] grid w-[618px] grid-cols-2 gap-2.5">
          {[
            confirmed ? ["Asha Foods paid ₹56,640", "Money · Documents", "now"] : claimed ? ["Asha says INV-0142 is paid", "Money · Documents", "now"] : sent ? ["Asha opened INV-0142", "Documents", "now"] : ["Asha approved Website v2", "Projects", "12m ago"],
            ["Kavya viewed the contract", "Documents", "3h ago"],
          ].map(([title, where = "", when = ""]) => (
            <div key={where + when} className="ql-app-glass flex h-[50px] items-center gap-2.5 rounded-[18px] px-3">
              <GlossIcon name="wallet" className="!h-[24px] !w-[24px]" />
              <div className="min-w-0 flex-1"><p className="truncate text-[11.5px] font-semibold">{title}</p><p className="text-[9.5px] text-white/45">{where}</p></div>
              <span className="text-[9.5px] text-white/40">{when}</span>
            </div>
          ))}
        </div>

        <div className="ql-app-pill absolute bottom-[14px] left-[300px] flex h-[38px] w-[320px] items-center gap-2 rounded-full pl-2 pr-1.5">
          <Lee size={20} flat />
          <span className="flex-1 text-[12px] text-white/50">Ask Lee or find a page…</span>
          <span className="rounded-[6px] bg-white/[0.07] px-1.5 py-0.5 font-mono text-[9px] text-white/45">Alt L</span>
        </div>

        {/* The invoice side panel slides in over Home, like the app's document viewer. */}
        <div className="ql-app-sheet absolute bottom-[10px] left-[496px] top-[44px] w-[314px] rounded-[22px] p-4 transition-[transform,opacity] duration-500"
          style={{ transform: panel ? "translateX(0)" : "translateX(340px)", opacity: panel ? 1 : 0, transitionTimingFunction: SPRING }}>
          <div className="flex items-center gap-2">
            <p className="text-[12px] font-medium text-white/55">Invoice · INV-0142</p>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sent ? "bg-[oklch(0.62_0.13_250/0.18)] text-[oklch(0.82_0.1_250)]" : "bg-white/[0.08] text-white/60"}`}>{sent ? "Sent" : "Draft"}</span>
            <X className="ml-auto h-4 w-4 text-white/40" />
          </div>
          <p className="ql-num mt-3 text-[30px] font-semibold leading-none tracking-[-0.045em]"><span className="mr-0.5 align-top text-[0.5em] text-white/50">₹</span>56,640</p>
          <p className="mt-1.5 text-[11.5px] text-white/50">Website redesign · v2 · incl. GST</p>
          <div className="mt-3.5 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] bg-white/[0.06] text-[11px]">
            <div className="bg-[var(--a-surface)] px-3 py-2"><p className="text-white/40">From</p><p className="font-medium">Riya Design</p></div>
            <div className="bg-[var(--a-surface)] px-3 py-2"><p className="text-white/40">To</p><p className="font-medium">Asha Foods</p></div>
          </div>
          <div className="mt-4 space-y-1.5 text-[11.5px]">
            <p className="flex justify-between text-white/55"><span>Website redesign · v2</span><span className="ql-num">₹48,000</span></p>
            <p className="flex justify-between text-white/55"><span>GST 18%</span><span className="ql-num">₹8,640</span></p>
            <div className="h-px bg-white/[0.08]" />
            <p className="flex justify-between pt-0.5 font-semibold"><span>Total</span><span className="ql-num">₹56,640</span></p>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-[10px] text-white/45">
            {["Created", "Sent", "Opened", "Paid"].map((s, i) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${i === 0 || (i === 1 && sent) ? "bg-[var(--l-mint)]" : "border border-white/25"}`} />{s}
                {i < 3 && <span className="h-px w-3 bg-white/15" />}
              </span>
            ))}
          </div>
          <p className="mt-5 text-[11px] font-medium text-white/50">Send it by</p>
          <div className="mt-2 grid h-[34px] grid-cols-3 gap-1 rounded-full bg-white/[0.06] p-1 text-[11px]">
            {[["Email", Mail], ["WhatsApp", MessageCircle], ["Copy link", null]].map(([label, Icon]) => {
              const on = (label === "WhatsApp") === whatsapp;
              const I = Icon as typeof Mail | null;
              return <span key={label as string} className={`flex items-center justify-center gap-1 rounded-full transition-colors duration-200 ${on && label !== "Copy link" ? "bg-white text-[#0d1210] font-semibold" : "text-white/60"}`}>{I && <I className="h-3 w-3" />}{label as string}</span>;
            })}
          </div>
          <span className={`ql-app-green mt-3 flex h-10 items-center justify-center gap-2 rounded-full text-[13px] font-semibold transition-transform ${press(3500)}`}>
            {sent ? <><Check className="h-4 w-4" strokeWidth={3} />Sent</> : <><MessageCircle className="h-4 w-4" />Send invoice</>}
          </span>
        </div>

        <AnimatePresence>
          {((sent && t < 5600) || (confirmed && t < 12800)) && (
            <motion.div key={confirmed ? "paid" : "sent"} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="absolute bottom-[62px] left-[300px] flex h-[44px] w-[320px] items-center justify-center gap-2.5 rounded-full bg-white px-4 text-[12.5px] font-medium text-[#0d1210] shadow-[0_16px_34px_-12px_rgb(0_0_0/0.6)]">
              {confirmed ? <Lee mood="celebrate" size={24} flat /> : <Check className="h-4 w-4 text-[var(--l-green)]" strokeWidth={3} />}
              {confirmed ? "Payment confirmed · receipt sent" : "INV-0142 sent to Asha by WhatsApp"}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- Asha's phone: her client portal ---------- */}
      <div className="ql-phone absolute left-[850px] top-[40px] h-[580px] w-[262px] rounded-[46px] p-2">
        <div className="ql-app-screen relative h-full overflow-hidden rounded-[38px]">
          <div className="flex h-[30px] items-center justify-between px-6 pt-1 text-[11px] font-semibold"><span>9:41</span><span className="h-[17px] w-[62px] rounded-full bg-black" /><span className="w-7" /></div>
          <div className="ql-app-pill mx-2.5 mt-1.5 flex h-[38px] items-center gap-2 rounded-full pl-1.5 pr-1.5">
            <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#0d1210] text-[11px] font-bold text-[var(--l-mint)] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">R</span>
            <span className="flex-1 text-[11.5px] font-semibold">Riya Design</span>
            <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-white/[0.07]"><Bell className="h-3 w-3" /></span>
            <span className="ql-app-green grid h-[26px] w-[26px] place-items-center rounded-full text-[11px] font-semibold">A</span>
          </div>
          <div className="px-3.5">
            <p className="mt-3 text-[7.5px] font-medium uppercase tracking-[0.12em] text-white/45">Asha Foods · Client portal</p>
            <p className="mt-1 text-[20px] font-semibold leading-[1.05] tracking-[-0.035em]">Good morning,<br /><span className="sky-type">Asha Rao.</span></p>
            <p className="mt-1.5 text-[10.5px] text-white/55">{paid ? "All paid up. Thank you." : said ? "Riya Design will confirm your payment." : due ? <>You have <b className="font-semibold text-white">1 thing</b> to look at.</> : "Nothing needs you right now."}</p>
            <div className="mt-2.5 flex gap-1.5">
              {["Pay", "Message", "My project"].map((c) => (
                <span key={c} className="ql-app-pill flex h-[24px] items-center gap-1 rounded-full px-2.5 text-[10px] font-medium">
                  {c}{c === "Pay" && due && !said && <span className="ql-app-green grid h-[14px] w-[14px] place-items-center rounded-full text-[8px] font-bold">1</span>}
                </span>
              ))}
            </div>
          </div>

          {/* The portal's Amount due card */}
          <div className="ql-app-glass mx-2.5 mt-3 rounded-[22px]">
            <div className="flex items-center gap-3 p-3">
              {paid ? <span className="ql-app-green grid h-[46px] w-[42px] place-items-center rounded-[13px]"><Check className="h-5 w-5" strokeWidth={3} /></span>
                : due ? <span className="ql-app-metal grid h-[46px] w-[42px] place-items-center rounded-[13px] leading-none"><span className="ql-num text-[17px] font-semibold">5</span><span className="-mt-2 text-[6.5px] font-semibold tracking-[0.1em] text-white/55">DAYS</span></span>
                : <span className="ql-app-metal grid h-[46px] w-[42px] place-items-center rounded-[13px]"><GlossIcon name="wallet" className="!h-5 !w-5" /></span>}
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[7.5px] font-medium uppercase tracking-[0.1em] text-white/45">Amount due{said && !paid && <span className="rounded-full bg-[oklch(0.8_0.14_80/0.22)] px-1.5 py-px text-[7.5px] normal-case tracking-normal text-[oklch(0.85_0.12_80)]">Paid, to confirm</span>}</p>
                <p className="ql-num mt-0.5 text-[24px] font-semibold leading-none tracking-[-0.045em]"><span className="mr-0.5 align-top text-[0.45em] text-white/50">₹</span>{due && !paid ? "56,640" : "0"}</p>
                <p className="mt-1 truncate text-[9.5px] text-white/50">{paid ? "INV-0142 · receipt in Documents" : due ? "INV-0142 · due 23 Dec" : "Nothing due right now"}</p>
              </div>
            </div>
            <div className="mx-3 h-px bg-white/[0.07]" />
            <div className="m-2 rounded-[16px] bg-black/25 p-3">
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold">₹{paid ? "1,74,640" : "1,18,000"} paid</p>
                <p className="text-[9.5px] text-white/45">of ₹1,74,640</p>
              </div>
              <div className="mt-2 flex gap-1">
                {[59, 59, 56.64].map((s, i) => <span key={i} className={`h-[5px] rounded-full transition-colors duration-500 ${i < 2 || paid ? "bg-[var(--l-mint)]" : "bg-white/[0.1]"}`} style={{ flexGrow: s }} />)}
              </div>
              <ul className="mt-2.5 space-y-1.5 text-[9.5px]">
                {[["Design", "4 Nov", "59,000", true], ["Frontend", "2 Dec", "59,000", true], ["Website v2", due ? "due 23 Dec" : "Later", "56,640", paid]].map(([label, when, amt, done]) => (
                  <li key={label as string} className="flex items-center gap-2">
                    <span className={`grid h-[14px] w-[14px] shrink-0 place-items-center rounded-full ${done ? "ql-app-green" : "ring-1 ring-inset ring-white/25"}`}>{done && <Check className="h-2 w-2" strokeWidth={4} />}</span>
                    <span className={`flex-1 ${done ? "text-white/50" : "font-medium"}`}>{label as string}</span>
                    <span className="text-white/45">{when as string}</span>
                    <span className="w-[3.6em] text-right font-medium tabular-nums">₹{amt as string}</span>
                  </li>
                ))}
              </ul>
              <span className={`mt-3 flex h-9 items-center justify-center gap-1.5 rounded-full text-[11.5px] font-semibold transition-[transform,background-color,color] duration-300 ${paid ? "ql-app-green" : said ? "bg-white/[0.07] text-white/60" : due ? "bg-white text-[#0d1210]" : "bg-white/[0.05] text-white/35"} ${press(6150)}`}>
                {paid ? <><Check className="h-3.5 w-3.5" strokeWidth={3} />Paid · Receipt sent</> : said ? "Waiting for Riya Design to confirm" : due ? "Pay INV-0142" : "No payment due"}
              </span>
            </div>
          </div>

          <div className="absolute inset-x-2.5 bottom-3 flex items-center gap-1.5">
            <span className="flex h-[34px] flex-1 items-center justify-center gap-1.5 rounded-full bg-white text-[11px] font-semibold text-[#0d1210]"><GlossIcon name="home" className="!h-4 !w-4" />Overview</span>
            {(["folder", "documents", "wallet", "chat"] as GlossName[]).map((g) => <span key={g} className="ql-app-pill grid h-[34px] w-[34px] place-items-center rounded-full"><GlossIcon name={g} className="!h-[18px] !w-[18px]" /></span>)}
          </div>

          {/* The invoice's "Pay with" sheet: the studio's UPI and bank, then "I've paid". */}
          <div className="ql-app-sheet absolute inset-x-0 bottom-0 top-[150px] rounded-t-[26px] px-3 pt-2 transition-[transform] duration-500" style={{ transform: sheet ? "translateY(0)" : "translateY(105%)", transitionTimingFunction: SPRING }}>
            <span className="mx-auto block h-1 w-9 rounded-full bg-white/20" />
            <p className="mt-2.5 text-[9.5px] text-white/50">INV-0142 · Website v2 · from Riya Design</p>
            <p className="ql-num mt-1 text-[26px] font-semibold leading-none tracking-[-0.045em]"><span className="mr-0.5 align-top text-[0.45em] text-white/50">₹</span>56,640</p>
            <div className="mt-4 flex items-baseline justify-between"><p className="text-[10px] font-medium text-white/50">Pay with</p><p className="text-[9px] text-white/40">Picked by Riya Design</p></div>
            <div className="mt-2 space-y-2">
              <div className={`flex h-[48px] items-center gap-2.5 rounded-[16px] border px-3 transition-colors duration-300 ${opened ? "border-white/30 bg-white/[0.05]" : "border-white/[0.09]"} ${press(7150)}`}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.07]"><Smartphone className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1"><span className="block text-[11.5px] font-semibold">Pay with UPI</span><span className="block truncate text-[9px] text-white/45">{opened ? "Opened in your UPI app · amount filled in" : "Main UPI · riya.design@bank"}</span></span>
                {opened ? <Check className="h-4 w-4 text-[var(--l-mint)]" strokeWidth={3} /> : <ArrowUpRight className="h-4 w-4 text-white/45" />}
              </div>
              <div className="flex h-[48px] items-center gap-2.5 rounded-[16px] border border-white/[0.09] px-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.07]"><Landmark className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1"><span className="block text-[11.5px] font-semibold">Pay by bank transfer</span><span className="block truncate text-[9px] text-white/45">Current account · Riya Design</span></span>
                <ChevronDown className="h-4 w-4 text-white/45" />
              </div>
            </div>
            <span className={`mt-[18px] flex h-[38px] items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold transition-[transform,background-color] duration-300 ${said ? "ql-app-green" : "bg-white text-[#0d1210]"} ${press(8200)}`}>
              {said ? <><Check className="h-3.5 w-3.5" strokeWidth={3} />Told Riya Design</> : "I've paid"}
            </span>
            <p className="mt-2 text-center text-[9px] text-white/40">The money goes straight to Riya Design.</p>
          </div>

          <div className="absolute inset-x-2 top-2 rounded-[20px] bg-[#26262b]/95 px-3.5 py-2.5 shadow-lg backdrop-blur transition-[transform,opacity] duration-500"
            style={{ transform: notif ? "translateY(0)" : "translateY(-120%)", opacity: notif ? 1 : 0, transitionTimingFunction: SPRING }}>
            <p className="text-[9.5px] font-medium text-white/50">WhatsApp · now</p>
            <p className="mt-0.5 text-[11.5px] font-semibold leading-snug">Riya Design: invoice INV-0142 for ₹56,640. Pay it in your portal.</p>
          </div>
        </div>
      </div>

      <Cursor x={riya.x} y={riya.y} name="Riya" tone="#e2ff7a" show click={click("riya")} down={down("riya")} />
      <Cursor x={asha.x} y={asha.y} name="Asha · client" tone="#d9ccff" show={t >= 5200 && t < 9800} click={click("asha")} down={down("asha")} />
    </div>
  );
}

export function Showcase() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { margin: "-20% 0px" });
  const reduce = useReducedMotion();
  const [boxW, setBoxW] = useState(1100);
  const [t, setT] = useState(0);
  useEffect(() => { if (reduce) setT(11500); }, [reduce]);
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

  // Phones: zoom in and let a camera follow the action (laptop → phone → confirm → the phone, paid).
  const narrow = boxW < 900;
  const zoom = narrow ? Math.min(1, boxW / 600) : Math.min(1, boxW / W);
  const focus = t < 4300 ? 600 : t < 8700 ? 980 : t < 11300 ? 680 : 980;
  const camX = narrow ? Math.max(boxW - W * zoom, Math.min(0, boxW / 2 - focus * zoom)) : (boxW - W * zoom) / 2;

  const step = STEPS.reduce((acc, s, i) => (t >= s.at ? i : acc), 0);

  return (
    <div id="watch" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Watch it work" title="Invoice out." accent="Money in."
        lead="Send it on WhatsApp. Your client pays you by UPI or bank from their portal, and you confirm it in one tap." className="mx-auto" />

      <div className="ql-watch mt-12">
        <picture className="ql-watch-sky" aria-hidden>
          <source media="(max-width: 900px)" srcSet="/landing/meadow/watch-dusk-1400.webp" />
          <img src="/landing/meadow/watch-dusk.webp" alt="" loading="lazy" decoding="async" />
        </picture>
        <span aria-hidden className="ql-watch-grain" />
        <div ref={box} className="relative w-full overflow-hidden" style={{ height: H * zoom }}>
          <div className="absolute left-0 top-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]" style={{ width: W, height: H, transform: `translateX(${camX}px) scale(${zoom})`, transformOrigin: "0 0" }}>
            <Stage t={t} />
          </div>
        </div>

        <div className="ql-steps relative mx-auto mt-6 flex max-w-[560px] gap-1.5 rounded-full p-1.5" role="group" aria-label="Demo steps">
          {STEPS.map((s, i) => {
            const end = STEPS[i + 1]?.at ?? 13600;
            const fill = i < step ? 1 : i === step ? seg(t, s.at, end) : 0;
            return (
              <button key={s.label} type="button" aria-current={i === step ? "step" : undefined} onClick={() => { jump.current = s.at; setT(s.at); }}
                className="relative flex h-10 flex-1 items-center justify-center overflow-hidden rounded-full text-[13px] font-medium text-white/60 transition-colors hover:text-white sm:text-sm">
                <span aria-hidden className="absolute inset-y-0 left-0 rounded-full bg-white/[0.14]" style={{ width: `${fill * 100}%` }} />
                <span className="relative"><span className="mr-1.5 opacity-50">{i + 1}</span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
