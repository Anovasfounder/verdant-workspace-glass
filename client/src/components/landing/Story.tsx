"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BB, Butterfly, COTTAGE_WINDOW, CRANK, Cottage, Defs, FarHills, FlowerBeds, Foreground, HIP, Meadow, PathTile, Rays, Rider, Sky, TILE, TreeLine, knee, rng, type RiderRefs } from "./garden";
import { Face, Laptop, NOTE, REVISIONS, Room } from "./inside";
import "./story.css";

/**
 * The landing page: a 33-second animated short. Press play and it runs on its own (no scroll).
 * A guy rides his old roadster through a dreamy garden at golden hour, reaches his cottage at
 * dusk, the camera flies in through the window, a note on his MacBook unrolls into a very long
 * list of revisions, and he goes "ouch".
 *
 * Everything is painted SVG in a 1600 × 900 world. One clock drives it: each frame only writes
 * transforms, opacity and a few SVG attributes, so it stays smooth.
 */

const W = 1600, H = 900, END = 33.4;
const SPEED = 250; // world units a second at full pedal
const T = { decel: 10.8, stop: 15, look: 15.3, zoom: 16.6, zoomEnd: 19.4, room: 19.2, ping: 21.6, screen: 23.4, write: 23.8, unroll: 25, unrollEnd: 28.4, face: 28.9, shock: 29.4, ouch: 30.2, iris: 32, end: END };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const easeIn = (x: number) => { const t = clamp01(x); return t * t * t; };
const easeInOut = (x: number) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Speed 0…1: roll away, cruise, ease to a stop at the cottage. */
const speed = (t: number) => (t <= 0 ? 0 : t < 1.8 ? smooth(t / 1.8) : t < T.decel ? 1 : 1 - smooth((t - T.decel) / (T.stop - T.decel)));
/** Distance travelled, integrated once up front. */
const STEP = 1 / 240;
const DIST = (() => { const out = [0]; let d = 0; for (let t = 0; t < 20; t += STEP) { d += speed(t) * SPEED * STEP; out.push(d); } return out; })();
const dist = (t: number) => { const i = Math.max(0, t) / STEP, k = Math.floor(i); const a = DIST[Math.min(k, DIST.length - 1)]!, b = DIST[Math.min(k + 1, DIST.length - 1)]!; return a + (b - a) * (i - k); };
const D_STOP = dist(T.stop);

/** Garden layers: how fast each moves relative to the path. */
const LAYERS = [
  { id: "hills", f: 0.06, top: 330, el: FarHills },
  { id: "trees", f: 0.18, top: 300, el: TreeLine },
  { id: "haze", f: 0, top: 0, el: null },
  { id: "meadow", f: 0.38, top: 520, el: Meadow },
  { id: "beds", f: 0.62, top: 590, el: FlowerBeds },
] as const;
const RIDER = { x: 560, left: 560 - 225, top: 812 - 518 };
const COTTAGE = { left: 840, top: 735 - 480 };

const petals = (() => { const r = rng(3); return Array.from({ length: 16 }, () => ({ x: r() * 1600, y: r() * 500, d: 5 + r() * 6, delay: -r() * 10, s: 0.6 + r() * 0.8 })); })();
const flies = (() => { const r = rng(9); return Array.from({ length: 26 }, () => ({ x: r() * 1600, y: 380 + r() * 420, d: 4 + r() * 5, delay: -r() * 8, s: 2 + r() * 3 })); })();

type Phase = "ready" | "playing" | "ended";

export function Story() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [still, setStill] = useState(false);
  const el = useRef<Record<string, Element | null>>({});
  const r = useCallback((k: string) => (n: Element | null) => { el.current[k] = n; }, []);
  const rider = useRef<RiderRefs>({ rear: null, front: null, body: null, head: null, legN: null, legF: null, shinN: null, shinF: null, shoeN: null, shoeF: null, crankN: null, crankF: null, pedN: null, pedF: null });
  const setRider = useCallback(<K extends keyof RiderRefs>(k: K) => (n: RiderRefs[K]) => { rider.current[k] = n; }, []);
  const view = useRef({ w: 1440, h: 900, reduce: false });
  const audio = useRef<AudioContext | null>(null);
  const fired = useRef(new Set<string>());

  /* ---------- sound: a bicycle bell, a notification ping, a little thud ---------- */
  const tone = (freqs: number[], dur: number, gain: number, type: OscillatorType = "sine") => {
    const ctx = audio.current;
    if (!ctx) return;
    const now = ctx.currentTime, g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    g.connect(ctx.destination);
    for (const f of freqs) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, now); o.connect(g); o.start(now); o.stop(now + dur); }
  };
  const cue = (id: string, t: number, at: number, play: () => void) => { if (t >= at && !fired.current.has(id)) { fired.current.add(id); play(); } };

  /* ---------- one frame of the film ---------- */
  const frame = useCallback((t: number) => {
    const E = el.current, R = rider.current, { w: vw, h: vh, reduce } = view.current;
    const set = (k: string, css: Partial<CSSStyleDeclaration>) => { const n = E[k] as HTMLElement | null; if (n) Object.assign(n.style, css); };
    const show = (k: string, o: number) => set(k, { opacity: String(o), visibility: o > 0.001 ? "visible" : "hidden" });

    // Parts that live inside the painted SVGs, looked up once
    E["glow"] ??= E["cottage"]?.querySelector(".lp-cottage-glow") ?? null;
    E["ping"] ??= E["room"]?.querySelector(".lp-ping") ?? null;
    const d = dist(t);
    // Garden parallax
    for (const L of LAYERS) if (L.f) set(L.id, { transform: `translate3d(${-((d * L.f) % TILE)}px,0,0)` });
    set("path", { transform: `translate3d(${-(d % TILE)}px,0,0)` });
    set("fg", { transform: `translate3d(${-((d * 1.55) % TILE)}px,0,0)` });
    set("cottage", { transform: `translate3d(${COTTAGE.left + D_STOP - d}px,${COTTAGE.top}px,0)` });
    const dusk = smooth((t - 5) / (T.stop - 5));
    show("dusk", dusk * 0.66);
    show("dusk2", dusk * 0.3);
    show("glow", 0.25 + dusk * 0.75);
    show("rays", 1 - dusk * 0.8);
    show("flies", 0.15 + dusk * 0.85);

    // Rider: wheels, cranks, legs by IK, a small bob, and a look up at the cottage
    const a = d / 38, wheel = ((d / 88) * 180) / Math.PI;
    R.rear?.setAttribute("transform", `rotate(${wheel} 110 300)`);
    R.front?.setAttribute("transform", `rotate(${wheel} 338 300)`);
    const legs = [[a, R.crankN, R.pedN, R.legN, R.shinN, R.shoeN, HIP.x + 2, HIP.y + 2], [a + Math.PI, R.crankF, R.pedF, R.legF, R.shinF, R.shoeF, HIP.x - 4, HIP.y]] as const;
    for (const [ang, crank, ped, leg, shin, shoe, hx, hy] of legs) {
      const px = BB.x + Math.cos(ang) * CRANK, py = BB.y + Math.sin(ang) * CRANK;
      crank?.setAttribute("x1", String(BB.x)); crank?.setAttribute("y1", String(BB.y)); crank?.setAttribute("x2", String(px)); crank?.setAttribute("y2", String(py));
      ped?.setAttribute("x", String(px - 11)); ped?.setAttribute("y", String(py - 3.5));
      const ax = px - 2, ay = py - 12, k = knee(hx, hy, ax, ay);
      leg?.setAttribute("d", `M${hx} ${hy} L${k.x} ${k.y}`);
      shin?.setAttribute("d", `M${k.x} ${k.y} L${ax} ${ay}`);
      shoe?.setAttribute("transform", `translate(${ax} ${ay + 4})`);
    }
    const pedalling = speed(t);
    R.body?.setAttribute("transform", `translate(0 ${Math.sin(a * 2) * 1.6 * pedalling})`);
    const look = smooth((t - T.look) / 0.8) - smooth((t - T.zoom) / 0.6) * 0.4;
    R.head?.setAttribute("transform", `rotate(${-9 * look} 226 34)`);
    set("rider", { transform: `translate3d(${RIDER.left}px,${RIDER.top + Math.sin(d / 37) * 1.2 * pedalling}px,0)` });

    // Butterfly keeps him company for most of the ride, then drifts off
    const bf = smooth((t - 2) / 1.2) * (1 - smooth((t - 12.5) / 1.5));
    const away = Math.max(0, t - 12) * 140;
    set("butterfly", { opacity: String(bf), transform: `translate3d(${720 + Math.sin(t * 0.9) * 90 + away}px,${330 + Math.sin(t * 1.7) * 50 - away * 0.4}px,0)` });

    // Room: the ping, the screen light
    show("ping", seg(t, T.ping, T.ping + 0.25) * (1 - seg(t, T.screen - 0.4, T.screen)));

    // The note: it writes itself, pauses, then unrolls off the desk onto the floor
    const L = lerp(0, 330, easeOut(seg(t, T.write, T.write + 0.8))) + (NOTE.len - 330) * easeIn(seg(t, T.unroll, T.unrollEnd)) ** 0.8;
    set("note", { clipPath: `inset(0 0 ${Math.max(0, NOTE.len - L)}px 0)`, transform: `rotate(-2deg) scale(${lerp(0.86, 1, easeOut(seg(t, T.write - 0.3, T.write + 0.3)))})` });
    set("roll", { transform: `translate3d(0,${L}px,0) rotate(-2deg)`, opacity: String(seg(t, T.write, T.write + 0.2) * (t > T.unrollEnd + 0.3 ? 0.6 : 1)) });

    // Face: read → shock → ouch, with a shake
    const face = E["face"]?.querySelector("svg");
    const expr = t < T.shock ? "read" : t < T.ouch ? "wide" : "ouch";
    if (face && face.getAttribute("data-face") !== expr) { face.setAttribute("data-face", expr); (E["face"] as HTMLElement).dataset["face"] = expr; }
    const shake = !reduce && t > T.ouch && t < T.ouch + 0.7 ? Math.sin(t * 90) * 7 * (1 - seg(t, T.ouch, T.ouch + 0.7)) : 0;
    set("faceArt", { transform: `translate3d(${shake}px,${Math.abs(shake) * 0.3}px,0)` });
    // Iris: from just past the frame corners down to a ring around his face, a beat, then shut.
    const ir = t < T.iris ? 1500 : 980 - 820 * easeInOut(seg(t, T.iris, T.iris + 0.75)) - 160 * easeIn(seg(t, T.end - 0.6, T.end - 0.15));
    (E["iris"] as HTMLElement | null)?.style.setProperty("--r", `${Math.max(0, ir)}px`);

    // Scenes (cross-fades) and the warm flash through the window
    show("garden", t < T.room + 0.05 ? 1 : 0);
    show("flash", seg(t, T.zoomEnd - 1.1, T.zoomEnd - 0.1) * (1 - seg(t, T.zoomEnd, T.zoomEnd + 0.9)));
    show("room", t >= T.room && t < T.screen + 0.45 ? 1 : 0);
    show("screen", seg(t, T.screen, T.screen + 0.4) * (t < T.face + 0.35 ? 1 : 0));
    show("face", seg(t, T.face, T.face + 0.3));

    // Camera: follow, then fly into the window; settle in the room; follow the note down; push in on the face
    const ww = W;
    let cx = 800, cy = 450, z = 1, wh = H;
    // Portrait screens see ~400 of the 1600 units: keep the rider, not the road ahead, in frame.
    const narrow = clamp01((1200 - vw / Math.max(vw / W, vh / H)) / 700);
    if (t < T.room) {
      const approach = smooth((t - 11.5) / (T.zoom - 11.5));
      const fly = easeIn(seg(t, T.zoom, T.zoomEnd));
      const win = { x: COTTAGE.left + COTTAGE_WINDOW.x, y: COTTAGE.top + COTTAGE_WINDOW.y };
      cx = lerp(lerp(RIDER.x + 140 - narrow * 120, 940, approach), win.x, smooth(seg(t, T.zoom - 0.4, T.zoom + 1.2)));
      cy = lerp(450 + approach * 20, win.y, smooth(seg(t, T.zoom - 0.4, T.zoom + 1.2)));
      z = (1 + approach * 0.06) * (1 + fly * 9);
    } else if (t < T.screen + 0.2) {
      cx = 900; cy = 470; z = lerp(1.3, 1.04, easeOut(seg(t, T.room, T.room + 2.2))) + seg(t, T.room + 2.2, T.screen) * 0.04;
    } else if (t < T.face) {
      wh = 2400; cx = 800;
      cy = Math.max(380, NOTE.y + L - 240);
      z = lerp(1.3, 1.04, easeOut(seg(t, T.screen, T.screen + 1.4)));
    } else {
      cx = 830; cy = 470; z = lerp(1.0, 1.08, seg(t, T.face, T.iris)) + (t > T.shock ? 0.05 * easeOut(seg(t, T.shock, T.shock + 0.25)) : 0);
    }
    if (!reduce) { cx += Math.sin(t * 0.6) * 4; cy += Math.cos(t * 0.45) * 3; }
    const S = Math.max(vw / W, vh / H) * z;
    const hw = vw / (2 * S), hh = vh / (2 * S);
    cx = ww < hw * 2 ? ww / 2 : Math.max(hw, Math.min(ww - hw, cx));
    cy = wh < hh * 2 ? wh / 2 : Math.max(hh, Math.min(wh - hh, cy));
    set("cam", { transform: `translate3d(${vw / 2 - cx * S}px,${vh / 2 - cy * S}px,0) scale(${S})` });
    set("progress", { transform: `scaleX(${clamp01(t / END)})` });

    // Sound cues
    cue("bell1", t, 0.4, () => { tone([2093, 3135], 1.1, 0.05); setTimeout(() => tone([2093, 3135], 1.1, 0.05), 180); });
    cue("bell2", t, T.look, () => { tone([2093, 3135], 1.3, 0.05); setTimeout(() => tone([2093, 3135], 1.3, 0.045), 200); });
    cue("ping", t, T.ping, () => { tone([1318], 0.35, 0.05); setTimeout(() => tone([1760], 0.5, 0.05), 110); });
    cue("ouch", t, T.ouch, () => tone([110, 82], 0.5, 0.12, "triangle"));
  }, []);

  /* ---------- clock ---------- */
  useEffect(() => {
    const onResize = () => { const n = el.current["root"] as HTMLElement | null; view.current.w = n?.clientWidth || window.innerWidth; view.current.h = n?.clientHeight || window.innerHeight; };
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    view.current.reduce = mq.matches;
    onResize();
    window.addEventListener("resize", onResize);
    // ?t=12.5 freezes the film at that second (for reviewing a frame).
    const seek = Number(new URLSearchParams(window.location.search).get("t"));
    if (phase !== "playing") { frame(phase === "ended" ? END : seek > 0 ? seek : 0); if (seek > 0) setStill(true); return () => window.removeEventListener("resize", onResize); }
    let t = 0, last = performance.now(), raf = 0;
    const tick = (now: number) => {
      t += Math.min((now - last) / 1000, 1 / 20); // a stalled tab doesn't skip the story
      last = now;
      frame(t);
      if (t >= END) { setPhase("ended"); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [phase, frame]);

  const play = () => {
    try { audio.current ??= new AudioContext(); void audio.current.resume(); } catch { /* no sound, still plays */ }
    fired.current.clear();
    setPhase("playing");
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.key === " " || e.key === "Enter") && phase !== "playing") { e.preventDefault(); play(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main ref={r("root")} className={`lp-root ${phase === "playing" ? "" : "lp-idle"}`} data-phase={phase}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap" precedence="default" />
      <Defs />
      <div className="lp-stage" aria-hidden>
        <div ref={r("cam")} className="lp-cam">
          {/* ---- Garden ---- */}
          <div ref={r("garden")} className="lp-scene">
            <Sky />
            <div ref={r("rays")} className="lp-abs"><Rays /></div>
            {LAYERS.map((L) => L.el ? (
              <div key={L.id} ref={r(L.id)} className="lp-layer" style={{ top: L.top }}><L.el /><L.el /></div>
            ) : (
              <div key={L.id} className="lp-haze" />
            ))}
            <div ref={r("dusk")} className="lp-dusk" />
            <div ref={r("cottage")} className="lp-abs lp-move"><Cottage /></div>
            <div ref={r("path")} className="lp-layer" style={{ top: 715 }}><PathTile /><PathTile /></div>
            <div ref={r("rider")} className="lp-abs lp-move"><Rider set={setRider} /></div>
            <div ref={r("butterfly")} className="lp-abs lp-move"><Butterfly /></div>
            <div ref={r("fg")} className="lp-layer" style={{ top: 690 }}><Foreground /><Foreground /></div>
            <div ref={r("dusk2")} className="lp-dusk" />
            <div className="lp-abs">
              {petals.map((p, i) => <span key={i} className="lp-petal" style={{ left: p.x, top: p.y, animationDuration: `${p.d}s`, animationDelay: `${p.delay}s`, scale: String(p.s) }} />)}
            </div>
            <div ref={r("flies")} className="lp-abs">
              {flies.map((f, i) => <span key={i} className="lp-fly" style={{ left: f.x, top: f.y, width: f.s, height: f.s, animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />)}
            </div>
          </div>

          {/* ---- Room ---- */}
          <div ref={r("room")} className="lp-scene" style={{ visibility: "hidden" }}>
            <Room />
          </div>

          {/* ---- MacBook + the note ---- */}
          <div ref={r("screen")} className="lp-scene lp-tall" style={{ visibility: "hidden" }}>
            <Laptop />
            <div ref={r("note")} className="lp-note" style={{ left: NOTE.x, top: NOTE.y, width: NOTE.w, height: NOTE.len }}>
              <span className="lp-tape" />
              <p className="lp-note-head">hey!! 🙂<br />here are the list of revisions:</p>
              <ol>
                {REVISIONS.map((x, i) => <li key={i} className={x.strike ? "lp-strike" : ""}>{x.text}</li>)}
              </ol>
            </div>
            <div ref={r("roll")} className="lp-roll" style={{ left: NOTE.x - 8, top: NOTE.y, width: NOTE.w + 16 }} />
          </div>

          {/* ---- Ouch ---- */}
          <div ref={r("face")} className="lp-scene" style={{ visibility: "hidden" }}>
            <div ref={r("faceArt")} className="lp-abs lp-move"><Face /></div>
            <p className="lp-ouch">ouch.</p>
            <div ref={r("iris")} className="lp-iris" />
          </div>
        </div>
        <div ref={r("flash")} className="lp-flash" />
        <div className="lp-grain" />
        <div className="lp-vignette" />
        <div className="lp-progress"><span ref={r("progress")} /></div>
      </div>

      <p className="sr-only">
        A short animated story: a young guy rides his old bicycle through a garden at golden hour, reaches his cottage at dusk,
        finds a note on his laptop with a very long list of client revisions, and says ouch.
      </p>

      {phase === "ready" && !still && (
        <div className="lp-cta">
          <button type="button" className="lp-play" onClick={play} aria-label="Play the story">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
          </button>
          <p className="lp-cap">Play · 30 sec · sound on</p>
        </div>
      )}
      {phase === "ended" && (
        <div className="lp-cta lp-cta-end">
          <p className="lp-fin">fin.</p>
          <button type="button" className="lp-replay" onClick={play}>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Watch again
          </button>
        </div>
      )}
    </main>
  );
}
