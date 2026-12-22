import { reduceMotion } from "@/lib/motion-pref";
import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { pickMood, type AvatarMood } from "@/data/avatars";

/*
 * The avatar's nervous system (spec: .claude/skills/avatars/SKILL.md).
 *
 * Mood engine: one app-wide state built from activity (pointer, keys, scroll), typing in a
 * field, the tab being hidden, contexts that features switch on while open (`pay`, `search`)
 * and short pulses (`celebrate`, `sneeze`…). React only hears about it when the mood
 * changes. Gaze: one rAF loop writes --ax/--ay (−1…1 toward the pointer) on each live
 * avatar's wrapper; CSS turns that into parallax. It stops as soon as the eyes settle.
 */

type Ctx = "pay" | "search";
const s = {
  lastActive: 0,
  typingUntil: 0,
  hidden: false,
  pulse: null as { mood: AvatarMood; until: number } | null,
  sleepAfter: 60_000,
  living: true,
  ctx: { pay: 0, search: 0 } as Record<Ctx, number>,
};
let mood: AvatarMood = "idle";
let timer = 0;
let installed = false;
const subs = new Set<() => void>();
const hops = new Set<() => void>();
const now = () => Date.now();

function compute() {
  const t = now();
  let next = pickMood({ now: t, lastActive: s.lastActive, typingUntil: s.typingUntil, hidden: s.hidden, pay: s.ctx.pay > 0, search: s.ctx.search > 0, pulse: s.pulse, sleepAfter: s.sleepAfter, living: s.living });
  // Coming back from a nap is its own little moment.
  if (mood === "sleepy" && next !== "sleepy" && !(s.pulse && s.pulse.until > t)) {
    s.pulse = { mood: "wake", until: t + 1500 };
    next = "wake";
  }
  if (next !== mood) { mood = next; subs.forEach((f) => f()); }
  schedule();
}

function schedule() {
  if (typeof window === "undefined") return;
  clearTimeout(timer);
  const t = now();
  const marks = [s.lastActive + s.sleepAfter, s.typingUntil, s.pulse?.until ?? 0].filter((m) => m > t);
  if (marks.length) timer = window.setTimeout(compute, Math.min(...marks) - t + 30);
}

function active() {
  s.lastActive = now();
  if (mood === "sleepy") compute();
}

const isField = (el: EventTarget | null) => {
  const e = el as HTMLElement | null;
  if (!e || !e.tagName) return false;
  if (e.isContentEditable) return true;
  if (e.tagName === "TEXTAREA") return true;
  return e.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit", "color", "file"].includes((e as HTMLInputElement).type);
};

function onKey(e: KeyboardEvent) {
  active();
  if (e.metaKey || e.ctrlKey || e.altKey || !isField(e.target)) return;
  if (e.key.length !== 1 && e.key !== "Backspace" && e.key !== "Enter") return;
  s.typingUntil = now() + 1500;
  compute();
  hops.forEach((f) => f());
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  s.lastActive = now();
  s.hidden = document.hidden;
  const opts = { passive: true, capture: true } as const;
  window.addEventListener("pointermove", active, opts);
  window.addEventListener("pointerdown", active, opts);
  window.addEventListener("wheel", active, opts);
  window.addEventListener("scroll", active, opts);
  window.addEventListener("touchstart", active, opts);
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", () => {
    s.hidden = document.hidden;
    if (!s.hidden) s.lastActive = now();
    compute();
  });
  compute();
}

const subscribe = (f: () => void) => { install(); subs.add(f); return () => { subs.delete(f); }; };
const noop = () => () => {};

export const avatarEngine = {
  /** Profile settings: living on/off and nap time. */
  configure({ living, sleepAfter }: { living: boolean; sleepAfter: number }) {
    if (s.living === living && s.sleepAfter === sleepAfter) return;
    s.living = living; s.sleepAfter = sleepAfter;
    if (installed) compute();
  },
  /** Play a mood for a moment (celebrate after money moves, the studio's mood tester…). */
  pulse(m: AvatarMood, ms = 2600) {
    install();
    s.lastActive = now();
    s.pulse = { mood: m, until: now() + ms };
    compute();
  },
  /** Count as activity (a poke wakes a napping avatar). */
  touch: active,
  get mood() { return mood; },
};

/** The current app-wide mood (only subscribes when `on`). */
export function useEngineMood(on = true): AvatarMood {
  return useSyncExternalStore(on ? subscribe : noop, () => (on ? mood : "idle"), () => "idle");
}

/** Switch a context on while a feature is open: `useAvatarContext("pay", sheet === "money")`. */
export function useAvatarContext(name: Ctx, on: boolean) {
  useEffect(() => {
    if (!on) return;
    install();
    s.ctx[name]++;
    compute();
    return () => { s.ctx[name]--; compute(); };
  }, [name, on]);
}

const reduced = () => typeof window !== "undefined" && reduceMotion();

/** A little hop on every keystroke while typing. */
export function useKeyHop(ref: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    if (!on || reduced()) return;
    let last = 0;
    const hop = () => {
      const t = performance.now();
      if (t - last < 120) return;
      last = t;
      ref.current?.querySelector<SVGGElement>(".av-hop")?.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-5px)" }, { transform: "translateY(0)" }],
        { duration: 230, easing: "cubic-bezier(.3,.7,.4,1)" },
      );
    };
    hops.add(hop);
    return () => { hops.delete(hop); };
  }, [ref, on]);
}

/* ---------- Gaze ---------- */

type Gazer = { el: HTMLElement; x: number; y: number; scene: boolean };
const gazers = new Set<Gazer>();
let px = -1, py = -1, raf = 0, gazeInstalled = false;

function frame() {
  raf = 0;
  let moving = false;
  const sheetOpen = document.documentElement.classList.contains("sheet-open");
  gazers.forEach((g) => {
    if (g.scene && sheetOpen) return; // hidden behind the open sheet
    let tx = 0, ty = 0;
    if (px >= 0) {
      const r = g.el.getBoundingClientRect();
      if (!r.width) return;
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.45);
      const d = Math.hypot(dx, dy, 150);
      tx = dx / d; ty = dy / d;
    }
    const nx = g.x + (tx - g.x) * 0.16, ny = g.y + (ty - g.y) * 0.16;
    if (Math.abs(nx - g.x) > 0.0015 || Math.abs(ny - g.y) > 0.0015) moving = true;
    g.x = nx; g.y = ny;
    g.el.style.setProperty("--ax", nx.toFixed(3));
    g.el.style.setProperty("--ay", ny.toFixed(3));
  });
  if (moving) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

function installGaze() {
  if (gazeInstalled) return;
  gazeInstalled = true;
  window.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; px = e.clientX; py = e.clientY; kick(); }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { px = -1; kick(); });
  window.addEventListener("scroll", kick, { passive: true, capture: true });
  // Phones have no pointer to follow: glance around now and then.
  if (window.matchMedia("(hover: none)").matches) {
    window.setInterval(() => {
      if (!gazers.size) return;
      const look = Math.random() < 0.35;
      px = look ? -1 : Math.random() * window.innerWidth;
      py = look ? -1 : Math.random() * window.innerHeight * 0.6;
      kick();
    }, 2800);
  }
}

/** Eyes (and the 3D parallax) follow the pointer. */
export function useGaze(ref: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || reduced()) return;
    installGaze();
    const g: Gazer = { el, x: 0, y: 0, scene: !!el.closest(".sheet-scene") };
    gazers.add(g);
    kick();
    return () => { gazers.delete(g); };
  }, [ref, on]);
}
