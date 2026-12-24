"use client";

import { domToCanvas } from "modern-screenshot";

/**
 * The macOS Genie: a panel pours through a curved funnel into its dock icon and back out.
 *
 * The panel is snapshotted to a texture and drawn as a WebGL mesh of thin rows, each row with
 * its own position and width, so the sides bend into S-curves and the text, corners and shadow
 * warp with it. One fixed canvas under the dock draws every running genie; the real panel is
 * hidden (or already gone) while it runs.
 *
 * Geometry, in a frame where "along" runs from the panel toward the icon (down, up, left or
 * right, whichever side the icon is on) and "across" is the other axis:
 *   W = panel rect, T = icon rect, smooth(v) = v²(3 − 2v)
 *   for a row at a:  v = clamp((a − W.a0) / (T.a0 − W.a0)),  funnel = lerp(W.c, T.c, smooth(v))
 *   drawn edges:     lerp(W.c, funnel, bend)
 *   leading edge:    lerp(W.a0, T.a0, slide);  trailing edge: min(leading + length, T.a1)
 *   bend  0→1 over t 0.00–0.50, slide 0→1 over t 0.10–1.00, both ease-in-out.
 * Restore runs the same t from 1 back to 0, and either can turn around mid-way.
 */

type Rect = { left: number; top: number; right: number; bottom: number };
type Dir = "down" | "up" | "left" | "right";
type Frame = { a0: number; a1: number; c0: number; c1: number };

export const GENIE_MS = 500;
export const GENIE_SLOW_MS = 1850;
const ROWS = 96;
/** Slow motion for checking the curve: Shift-click, or set this key to "1" in localStorage. */
const SLOW_KEY = "quicklee:genie-slow";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

function pickDir(w: Rect, t: Rect): Dir {
  const gaps: [Dir, number][] = [
    ["down", t.top - w.bottom], ["up", w.top - t.bottom],
    ["right", t.left - w.right], ["left", w.left - t.right],
  ];
  return gaps.reduce((best, g) => (g[1] > best[1] ? g : best))[0];
}

function frame(r: Rect, d: Dir): Frame {
  switch (d) {
    case "down": return { a0: r.top, a1: r.bottom, c0: r.left, c1: r.right };
    case "up": return { a0: -r.bottom, a1: -r.top, c0: r.left, c1: r.right };
    case "right": return { a0: r.left, a1: r.right, c0: r.top, c1: r.bottom };
    case "left": return { a0: -r.right, a1: -r.left, c0: r.top, c1: r.bottom };
  }
}

/** Screen point and texture coordinate for (along, across) and (texture across u, texture along v). */
function place(a: number, c: number, u: number, v: number, d: Dir, out: Float32Array, i: number) {
  const [x, y] = d === "down" ? [c, a] : d === "up" ? [c, -a] : d === "right" ? [a, c] : [-a, c];
  const [s, t] = d === "down" ? [u, v] : d === "up" ? [u, 1 - v] : d === "right" ? [v, u] : [1 - v, u];
  out[i] = x; out[i + 1] = y; out[i + 2] = s; out[i + 3] = t;
}

/** Fills `out` with a triangle strip (2 vertices per row, x y s t each) for progress t. */
function mesh(t: number, w: Frame, target: Frame, d: Dir, out: Float32Array) {
  const bend = easeInOut(clamp01(t / 0.5));
  const slide = easeInOut(clamp01((t - 0.1) / 0.9));
  const lead = lerp(w.a0, target.a0, slide);
  const trail = Math.min(lead + (w.a1 - w.a0), target.a1);
  const span = Math.max(1, target.a0 - w.a0);
  for (let i = 0; i <= ROWS; i++) {
    const f = i / ROWS;
    const a = lerp(lead, trail, f);
    const s = smooth(clamp01((a - w.a0) / span));
    const left = lerp(w.c0, lerp(w.c0, target.c0, s), bend);
    const right = lerp(w.c1, lerp(w.c1, target.c1, s), bend);
    place(a, left, 0, f, d, out, i * 8);
    place(a, right, 1, f, d, out, i * 8 + 4);
  }
}

/* ---------- the shared canvas ---------- */

type Run = {
  key: string;
  t: number;
  dir: 1 | -1;
  ms: number;
  from: Rect;
  last: Rect;
  side: Dir;
  target: () => Rect | null;
  tex: WebGLTexture;
  onDone?: ((minimized: boolean) => void) | undefined;
};

let gl: WebGLRenderingContext | null = null;
let canvas: HTMLCanvasElement | null = null;
let prog: { pos: number; uv: number; view: WebGLUniformLocation | null; alpha: WebGLUniformLocation | null; buf: WebGLBuffer | null } | null = null;
let raf = 0;
let then = 0;
const runs = new Map<string, Run>();
const verts = new Float32Array((ROWS + 1) * 8);
let probed: boolean | undefined;

function setup() {
  if (gl) return gl;
  canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  // Just under the quick dock (z-40), so the panel slides behind the icons and is clipped there.
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100dvh;pointer-events:none;z-index:39;display:none";
  const ctx = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!ctx) return null;
  const shader = (type: number, src: string) => {
    const s = ctx.createShader(type)!;
    ctx.shaderSource(s, src);
    ctx.compileShader(s);
    return s;
  };
  const p = ctx.createProgram()!;
  ctx.attachShader(p, shader(ctx.VERTEX_SHADER, `
    attribute vec2 pos; attribute vec2 uv; uniform vec2 view; varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(pos.x / view.x * 2.0 - 1.0, 1.0 - pos.y / view.y * 2.0, 0.0, 1.0); }`));
  ctx.attachShader(p, shader(ctx.FRAGMENT_SHADER, `
    precision mediump float; uniform sampler2D tex; uniform float alpha; varying vec2 vUv;
    void main() { gl_FragColor = texture2D(tex, vUv) * alpha; }`));
  ctx.linkProgram(p);
  if (!ctx.getProgramParameter(p, ctx.LINK_STATUS)) return null;
  ctx.useProgram(p);
  prog = { pos: ctx.getAttribLocation(p, "pos"), uv: ctx.getAttribLocation(p, "uv"), view: ctx.getUniformLocation(p, "view"), alpha: ctx.getUniformLocation(p, "alpha"), buf: ctx.createBuffer() };
  ctx.bindBuffer(ctx.ARRAY_BUFFER, prog.buf);
  ctx.enableVertexAttribArray(prog.pos);
  ctx.enableVertexAttribArray(prog.uv);
  ctx.vertexAttribPointer(prog.pos, 2, ctx.FLOAT, false, 16, 0);
  ctx.vertexAttribPointer(prog.uv, 2, ctx.FLOAT, false, 16, 8);
  ctx.enable(ctx.BLEND);
  ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA);
  ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  document.body.appendChild(canvas);
  gl = ctx;
  return gl;
}

function tick(now: number) {
  const ctx = gl!;
  const dt = then ? Math.min(64, now - then) : 16;
  then = now;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vw = window.innerWidth, vh = window.innerHeight;
  if (canvas!.width !== Math.round(vw * dpr) || canvas!.height !== Math.round(vh * dpr)) {
    canvas!.width = Math.round(vw * dpr);
    canvas!.height = Math.round(vh * dpr);
  }
  ctx.viewport(0, 0, canvas!.width, canvas!.height);
  ctx.clearColor(0, 0, 0, 0);
  ctx.clear(ctx.COLOR_BUFFER_BIT);
  ctx.uniform2f(prog!.view, vw, vh);
  const finished: Run[] = [];
  for (const run of runs.values()) {
    run.t = clamp01(run.t + (dt / run.ms) * run.dir);
    const live = run.target();
    // The icon's live position, so the panel follows it if the dock reflows mid-flight.
    if (live && live.right - live.left > 0) run.last = live;
    mesh(run.t, frame(run.from, run.side), frame(run.last, run.side), run.side, verts);
    ctx.bindTexture(ctx.TEXTURE_2D, run.tex);
    ctx.bufferData(ctx.ARRAY_BUFFER, verts, ctx.DYNAMIC_DRAW);
    // The last sliver melts into the icon instead of sitting square behind a round button.
    ctx.uniform1f(prog!.alpha, 1 - smooth(clamp01((run.t - 0.88) / 0.12)));
    ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, (ROWS + 1) * 2);
    if ((run.dir === 1 && run.t >= 1) || (run.dir === -1 && run.t <= 0)) finished.push(run);
  }
  for (const run of finished) {
    runs.delete(run.key);
    ctx.deleteTexture(run.tex);
  }
  if (runs.size) raf = requestAnimationFrame(tick);
  else {
    ctx.clear(ctx.COLOR_BUFFER_BIT);
    canvas!.style.display = "none";
    raf = 0;
    then = 0;
  }
  for (const run of finished) run.onDone?.(run.dir === 1);
}

function start() {
  if (raf) return;
  canvas!.style.display = "block";
  then = 0;
  raf = requestAnimationFrame(tick);
}

export const genie = {
  /** WebGL is there to draw the mesh. Without it callers show and hide the panel plainly. */
  supported() {
    if (probed === undefined) probed = typeof window !== "undefined" && !!setup();
    return probed;
  },
  slow(shift = false) {
    try { return shift || localStorage.getItem(SLOW_KEY) === "1"; } catch { return shift; }
  },
  active(key: string) {
    return runs.has(key);
  },
  /** Starts a genie: `minimize` pours the snapshot into the icon, otherwise it pours out of it. */
  run(o: { key: string; image: HTMLCanvasElement; rect: Rect; target: () => Rect | null; minimize: boolean; slow?: boolean; onDone?: (minimized: boolean) => void }) {
    const ctx = setup();
    const icon = o.target();
    if (!ctx || !icon) return false;
    const old = runs.get(o.key);
    if (old) ctx.deleteTexture(old.tex);
    const tex = ctx.createTexture()!;
    ctx.bindTexture(ctx.TEXTURE_2D, tex);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, o.image);
    runs.set(o.key, {
      key: o.key, t: o.minimize ? 0 : 1, dir: o.minimize ? 1 : -1, ms: o.slow ? GENIE_SLOW_MS : GENIE_MS,
      from: o.rect, last: icon, side: pickDir(o.rect, icon), target: o.target, tex, onDone: o.onDone,
    });
    start();
    return true;
  },
  /** Turns a running genie around from where it is now. */
  steer(key: string, minimize: boolean, onDone?: (minimized: boolean) => void) {
    const run = runs.get(key);
    if (!run) return false;
    run.dir = minimize ? 1 : -1;
    run.onDone = onDone;
    return true;
  },
};

/* ---------- snapshot ---------- */

const SHADOW_PAD = 36;
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/* The snapshot is an SVG image, which can't see the page's fonts. Embedding them is the slow
   part of a snapshot, so the @font-face rules the panel uses are turned into data URLs once
   and handed to every later snapshot. */
const fontData = new Map<string, Promise<string | null>>();
const asData = (url: string) => {
  let p = fontData.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => b && new Promise<string>((res) => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.readAsDataURL(b); }))
      .catch(() => null);
    fontData.set(url, p);
  }
  return p;
};

async function fontCss(el: HTMLElement) {
  const used = new Set<string>();
  for (const node of [el, ...Array.from(el.querySelectorAll<HTMLElement>("h1,h2,h3,p,span,b,button,input,label")).slice(0, 80)]) {
    const first = getComputedStyle(node).fontFamily.split(",")[0]?.trim().replace(/^["']|["']$/g, "");
    if (first) used.add(first);
  }
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let list: CSSRuleList;
    try { list = sheet.cssRules; } catch { continue; }
    for (const rule of Array.from(list)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = rule.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
      if (!used.has(family)) continue;
      const src = rule.style.getPropertyValue("src");
      const url = /url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/.exec(src)?.[1];
      if (!url) continue;
      rules.push(rule.cssText.replace(src, `url("${new URL(url, sheet.href ?? location.href).href}") format("woff2")`));
    }
  }
  const css = await Promise.all(rules.map(async (text) => {
    const url = /url\("([^"]+)"\)/.exec(text)?.[1];
    const data = url ? await asData(url) : null;
    return data && url ? text.replace(url, data) : "";
  }));
  return css.join("\n");
}

let warmed = false;
/**
 * The first snapshot also loads fonts and sets the library up, which can take most of a second.
 * Doing that once while the page is idle keeps the first open as quick as the rest.
 */
export function warmGenie() {
  if (warmed || typeof window === "undefined" || !genie.supported()) return;
  warmed = true;
  const run = () => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:-9999px;top:0;width:8px;height:8px;font:inherit";
    probe.textContent = "a";
    document.body.appendChild(probe);
    void fontCss(document.body)
      .then((cssText) => domToCanvas(probe, { font: cssText ? { cssText } : false }))
      .catch(() => null)
      .finally(() => probe.remove());
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

export type Shot = { image: HTMLCanvasElement; rect: Rect; dark: boolean; view: string };
const viewKey = () => `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;
/** A shot taken earlier can stand in for the panel if the theme and window haven't changed. */
export const shotFits = (s: Shot | undefined): s is Shot =>
  !!s && s.dark === document.documentElement.classList.contains("dark") && s.view === viewKey();

/**
 * Draws a glass panel into a canvas with its shadow around it. Backdrop blur can't be
 * captured, so the glass is filled with its own opaque tint, which is what it reads as.
 */
export async function snapshot(el: HTMLElement): Promise<Shot | null> {
  const box = el.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const css = getComputedStyle(el);
  const tint = css.getPropertyValue("--tint").trim() || css.backgroundColor;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  let shot: HTMLCanvasElement | null = null;
  try {
    const cssText = await withTimeout(fontCss(el), 1500);
    shot = await withTimeout(domToCanvas(el, {
      scale,
      font: cssText ? { cssText } : false,
      features: { copyScrollbar: false, restoreScrollPosition: true },
      style: { backgroundColor: tint, backdropFilter: "none", webkitBackdropFilter: "none" } as Partial<CSSStyleDeclaration>,
    }), 1500);
  } catch {
    return null;
  }
  if (!shot) return null;
  const pad = SHADOW_PAD;
  const image = document.createElement("canvas");
  image.width = Math.round((box.width + pad * 2) * scale);
  image.height = Math.round((box.height + pad * 2) * scale);
  const g = image.getContext("2d");
  if (!g) return null;
  g.scale(scale, scale);
  const dark = document.documentElement.classList.contains("dark");
  g.shadowColor = dark ? "rgba(0,0,0,0.5)" : "rgba(16,24,32,0.18)";
  g.shadowBlur = 30;
  g.shadowOffsetY = 12;
  g.fillStyle = tint;
  g.beginPath();
  g.roundRect(pad, pad, box.width, box.height, parseFloat(css.borderTopLeftRadius) || 0);
  g.fill();
  g.shadowColor = "transparent";
  g.drawImage(shot, pad, pad, box.width, box.height);
  return {
    image, dark, view: viewKey(),
    rect: { left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad },
  };
}
