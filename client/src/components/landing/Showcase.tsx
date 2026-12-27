"use client";

import { useInView } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SectionHead } from "./kit";

/*
 * "Watch it work": the real invoice flow, shown with real screens. Every frame in public/landing/watch
 * is a screenshot of the app itself (/demo as Arjun Studio at 1440 × 900, /demo/client as Asha at
 * 390 × 844, dark theme), taken while the flow was actually run:
 *   studio: Home → Documents → INV-015 → Copy link → Send invoice ("Client link copied")
 *   client: portal → Documents → INV-015 → Continue to payment → I've paid → UTR → Send to Arjun Studio
 *   studio: "Asha says it's paid" → Confirm ("Payment confirmed · receipt sent") · client: Paid
 * The cursors aim at the recorded centres of the buttons that were pressed. To change a screen, run the
 * flow again and replace the frames; if a button moves, update its point below.
 *
 * Speed: React renders only when a frame changes (a few times a loop). The cursors, click rings and
 * step bar are moved by one requestAnimationFrame loop that writes styles directly.
 *
 * Cursors travel on a shallow arc (deeper for longer trips) and settle on the button before they press it.
 * Only one person acts at a time: Arjun's cursor fades out while Asha pays and comes back for Confirm.
 * The pause button stops the loop where it is (a moving demo longer than 5 seconds needs one); a step
 * picked while paused shows that step and stays paused.
 */

const W = 1120, H = 600, LOOP = 17000;
// The laptop's screen: 1440-wide shots drawn 840 wide, under a 28px title bar. The phone's: 390-wide shots drawn 236 wide.
const SK = 840 / 1440, SX = 0, SY = 22 + 28;
const PK = 236 / 390, PX = 877, PY = 37;
const st = (x: number, y: number) => [SX + x * SK, SY + y * SK] as const;
const ph = (x: number, y: number) => [PX + x * PK, PY + y * PK] as const;

const STUDIO = [["s0", 0], ["s1", 1250], ["s2", 2350], ["s3", 3350], ["s4", 4250], ["s5", 10500], ["s6", 12000]] as const;
const PHONE = [["c0", 0], ["c1", 5400], ["c2", 6500], ["c3", 7600], ["c4", 8700], ["c4b", 9400], ["c5", 10200], ["c6", 12300]] as const;
const STEPS = [{ label: "Send", at: 0 }, { label: "Pay", at: 5000 }, { label: "Confirm", at: 10500 }, { label: "Paid", at: 12000 }] as const;
const ALT: Record<string, string> = {
  s0: "Quicklee Home for Arjun Studio: stat tiles, Needs your action and Recent notifications",
  s1: "Documents in Quicklee", s2: "Invoice INV-015 for ₹24,000 open as a draft, with Send it by Email, WhatsApp or Copy link",
  s3: "Copy link picked", s4: "INV-015 sent by link: Client link copied", s5: "Asha says it's paid: ₹24,000 by UPI, with Not received and Confirm",
  s6: "Payment confirmed · receipt sent; INV-015 is paid",
  c0: "Asha's client portal", c1: "Documents shared by Arjun Studio: INV-015 with Pay", c2: "INV-015 open in the portal: Review, Pay, Confirmed",
  c3: "Pay ₹24,000: pay Arjun Studio directly by UPI, bank transfer or QR, then I've paid", c4: "Tell Arjun Studio you've paid", c4b: "UPI and a UTR number filled in",
  c5: "Waiting for Arjun Studio to confirm", c6: "Paid, confirmed, with the receipt",
};

type Key = [t: number, x: number, y: number];
const k = (t: number, [x, y]: readonly [number, number]): Key => [t, x, y];
// Arjun (the studio) and Asha (the client). Points are the recorded button centres.
const ARJUN: Key[] = [k(0, [420, 300]), k(300, [420, 300]), k(1000, st(140, 418)), k(1500, st(140, 418)), k(2100, st(520, 486)), k(2600, st(520, 486)),
  k(3100, st(1120, 696)), k(3500, st(1120, 696)), k(4000, st(1059, 748)), k(4700, st(1059, 748)), k(5600, [470, 250]), k(10700, [470, 250]),
  k(11700, st(1128, 727)), k(12500, st(1128, 727)), k(13600, [500, 220])];
const ASHA: Key[] = [k(0, [1060, 600]), k(4800, [1060, 600]), k(5150, ph(237, 802)), k(5600, ph(237, 802)), k(6250, ph(195, 422)), k(6700, ph(195, 422)),
  k(7350, ph(195, 625)), k(7700, ph(195, 625)), k(7950, ph(195, 418)), k(8200, ph(195, 418)), k(8450, ph(195, 637)), k(8800, ph(195, 637)),
  k(9150, ph(195, 505)), k(9500, ph(195, 505)), k(9950, ph(195, 657)), k(10300, ph(195, 657)), k(10700, [1060, 600])];
const CLICKS = { arjun: [1100, 2200, 3200, 4100, 11850], asha: [5250, 6350, 7450, 8550, 9250, 10050] };
const SHOW_ASHA = [4800, 10700] as const;
// Arjun waits at rest while Asha acts; hide him then, so one cursor leads.
const HIDE_ARJUN = [5600, 10500] as const;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const at = <T,>(list: readonly (readonly [T, number])[], t: number) => list.reduce((acc, [, s], i) => (t >= s ? i : acc), 0);
function along(keys: Key[], t: number): [number, number] {
  if (t <= keys[0]![0]) return [keys[0]![1], keys[0]![2]];
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i]!, [t0, x0, y0] = keys[i - 1]!;
    if (t <= t1) {
      const e = ease(seg(t, t0, t1)), dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
      // Bow sideways by up to 8% of the trip (36px at most), zero at both ends, always to the same side.
      const bow = d < 1 ? 0 : (Math.min(36, d * 0.08) * Math.sin(Math.PI * e)) / d;
      return [x0 + dx * e + dy * bow, y0 + dy * e - dx * bow];
    }
  }
  const l = keys[keys.length - 1]!;
  return [l[1], l[2]];
}

/** A multiplayer cursor: a rounded pointer in the person's colour with a squared name tag. Moved from the animation loop. */
function Cursor({ name, tone, el }: { name: string; tone: string; el: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={el} className="ql-cursor pointer-events-none absolute left-0 top-0 z-30 opacity-0 transition-opacity duration-300" style={{ ["--c" as string]: tone }}>
      <span className="ql-click" />
      <svg width="24" height="24" viewBox="0 0 24 24" className="ql-cursor-arrow -ml-[5px] -mt-[3px] drop-shadow-[0_4px_8px_rgb(0_0_0/0.35)]">
        <path d="M5.5 3.2c0-.9 1-1.4 1.7-.8l13.4 11.1c.7.6.3 1.8-.7 1.8h-5.6c-.5 0-.9.2-1.2.6l-3.6 4.6c-.6.8-1.9.4-1.9-.6L5.5 3.2z" fill={tone} stroke="#0b1a12" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className="ql-cursor-tag absolute left-[17px] top-[19px] flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[7px] pl-1 pr-2 text-[11.5px] font-semibold text-[#0b1a12] shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_0_0_1px_rgb(11_26_18/0.25),0_8px_16px_-8px_rgb(0_0_0/0.55)]" style={{ background: tone }}>
        <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#0b1a12] text-[9px] font-bold text-white">{name[0]}</span>{name}
      </span>
    </div>
  );
}

function Frames({ list, on, w, h, sizes }: { list: readonly (readonly [string, number])[]; on: number; w: number; h: number; sizes: string }) {
  return (
    <>
      {list.map(([id], i) => (
        <img key={id} src={`/landing/watch/${id}.webp`} alt={i === on ? ALT[id] : ""} aria-hidden={i !== on} width={w} height={h} sizes={sizes} loading="lazy" decoding="async" draggable={false}
          className="absolute inset-0 h-full w-full select-none transition-opacity duration-[450ms] ease-out" style={{ opacity: i === on ? 1 : 0 }} />
      ))}
    </>
  );
}

export function Showcase() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { margin: "-15% 0px" });
  const reduce = useReducedMotion();
  const [boxW, setBoxW] = useState(1100);
  const [view, setView] = useState({ s: 0, c: 0, step: 0, cam: 0 });
  const [paused, setPaused] = useState(false);
  const [seek, setSeek] = useState(0);
  const clock = useRef({ start: 0, t: 0, jump: null as number | null });
  const arjun = useRef<HTMLDivElement>(null), asha = useRef<HTMLDivElement>(null);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (reduce) { setView({ s: STUDIO.length - 1, c: PHONE.length - 1, step: STEPS.length - 1, cam: 4 }); return; }
    if (!inView) return;
    let raf = 0, last = { s: -1, c: -1, step: -1, cam: -1 }, prev = clock.current.t;
    const c = clock.current;
    if (paused) prev = c.t; // No click rings for a frame shown while paused.
    const place = (el: HTMLDivElement | null, keys: Key[], t: number, clicks: number[], show: boolean) => {
      if (!el) return;
      const [x, y] = along(keys, t);
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      el.style.opacity = show ? "1" : "0";
      el.dataset["down"] = String(clicks.some((a) => t >= a - 120 && t < a + 140));
      // Restart the click ring each time the clock passes a click.
      if (clicks.some((a) => prev < a && t >= a)) { const r = el.firstElementChild as HTMLElement; r.classList.remove("ql-click-on"); void r.offsetWidth; r.classList.add("ql-click-on"); }
    };
    const paint = (t: number) => {
      place(arjun.current, ARJUN, t, CLICKS.arjun, t < HIDE_ARJUN[0] || t >= HIDE_ARJUN[1]);
      place(asha.current, ASHA, t, CLICKS.asha, t >= SHOW_ASHA[0] && t < SHOW_ASHA[1]);
      const step = STEPS.reduce((a, s, i) => (t >= s.at ? i : a), 0);
      STEPS.forEach((s, i) => { const f = fills.current[i]; if (f) f.style.width = `${(i < step ? 1 : i === step ? seg(t, s.at, STEPS[i + 1]?.at ?? 15800) : 0) * 100}%`; });
      if (stage.current) stage.current.style.opacity = String(Math.min(1, 1 - seg(t, 15800, 16500) + seg(t, 16600, 17000)));
      const next = { s: at(STUDIO, t), c: at(PHONE, t), step, cam: t < 2350 ? 0 : t < 5000 ? 1 : t < 10500 ? 2 : t < 12300 ? 3 : 4 };
      if (next.s !== last.s || next.c !== last.c || next.step !== last.step || next.cam !== last.cam) { last = next; setView(next); }
      prev = t;
    };
    if (paused) { c.jump = null; paint(c.t); return () => { c.start = 0; }; }
    const tick = (ms: number) => {
      if (c.jump !== null) { c.start = ms - c.jump; c.jump = null; prev = -1; }
      else if (!c.start) c.start = ms - c.t;
      const t = (ms - c.start) % LOOP;
      if (t < prev) prev = -1;
      c.t = t;
      paint(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); c.start = 0; };
  }, [inView, reduce, paused, seek]);

  // Phones: zoom in and let a camera follow the cursor (Documents → the send panel → the phone → Confirm → the phone, paid).
  const narrow = boxW < 900;
  const zoom = narrow ? Math.min(1, boxW / 540) : Math.min(1, boxW / W);
  const focus = [250, 560, 995, 600, 995][view.cam]!;
  const camX = narrow ? Math.max(boxW - W * zoom, Math.min(0, boxW / 2 - focus * zoom)) : (boxW - W * zoom) / 2;

  return (
    <div id="watch" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Watch it work" title="Invoice out." accent="Money in."
        lead="Send your client the link. They pay you by UPI or bank from their portal, and you confirm it in one tap." className="mx-auto" />

      <div className="ql-watch mt-12">
        <picture className="ql-watch-sky" aria-hidden>
          <source media="(max-width: 900px)" srcSet="/landing/meadow/watch-dusk-1400.webp" />
          <img src="/landing/meadow/watch-dusk.webp" alt="" loading="lazy" decoding="async" />
        </picture>
        <span aria-hidden className="ql-watch-grain" />
        <div ref={box} className="relative w-full overflow-hidden" style={{ height: H * zoom }}>
          <div className="absolute left-0 top-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]" style={{ width: W, height: H, transform: `translateX(${camX}px) scale(${zoom})`, transformOrigin: "0 0" }}>
            <div ref={stage} className="ql-stage">
              <div className="ql-shot-win absolute left-0 top-[22px] w-[840px] overflow-hidden rounded-[18px]">
                <div className="flex h-[28px] items-center gap-[6px] px-3">
                  <i className="h-[10px] w-[10px] rounded-full bg-[#ff5f57]" /><i className="h-[10px] w-[10px] rounded-full bg-[#febc2e]" /><i className="h-[10px] w-[10px] rounded-full bg-[#28c840]" />
                  <span className="mx-auto -translate-x-6 rounded-full bg-white/[0.07] px-12 py-[2px] text-[10.5px] font-medium text-white/50">quicklee.pro</span>
                </div>
                <div className="relative h-[525px] w-[840px] bg-[#0b0b0d]">
                  <Frames list={STUDIO} on={view.s} w={1640} h={1025} sizes="(max-width: 900px) 120vw, 840px" />
                </div>
              </div>
              <div className="ql-phone absolute left-[870px] top-[30px] w-[250px] rounded-[40px] p-[7px]">
                <div className="relative h-[511px] w-[236px] overflow-hidden rounded-[33px] bg-[#0b0b0d]">
                  <Frames list={PHONE} on={view.c} w={600} h={1298} sizes="236px" />
                </div>
              </div>
              <Cursor el={arjun} name="Arjun" tone="#e2ff7a" />
              <Cursor el={asha} name="Asha · client" tone="#d9ccff" />
            </div>
          </div>
        </div>

        <div className="ql-steps relative mx-auto mt-6 flex max-w-[560px] gap-1.5 rounded-full p-1.5" role="group" aria-label="Demo steps">
          {STEPS.map((s, i) => (
            <button key={s.label} type="button" aria-current={i === view.step ? "step" : undefined} onClick={() => { clock.current.jump = s.at; if (paused) { clock.current.t = s.at; setSeek((n) => n + 1); } }}
              className="relative flex h-10 flex-1 items-center justify-center overflow-hidden rounded-full text-[13px] font-medium text-white/60 transition-colors hover:text-white aria-[current=step]:text-white sm:text-sm">
              <span aria-hidden ref={(el) => { fills.current[i] = el; }} className="absolute inset-y-0 left-0 rounded-full bg-white/[0.14]" style={{ width: reduce ? "100%" : 0 }} />
              <span className="relative"><span className="mr-1.5 opacity-50">{i + 1}</span>{s.label}</span>
            </button>
          ))}
          {!reduce && (
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play the demo" : "Pause the demo"} title={paused ? "Play" : "Pause"}
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white">
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
