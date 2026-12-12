// Garden ride: painted parallax tiles, the cottage, the rider on his roadster, and the butterfly.
// Every tile is 1600 units wide and seamless: anything crossing an edge is drawn again on the other side.
import type { ReactNode } from "react";

export const TILE = 1600;

/** Seeded random, so the server and the browser draw the same garden. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The x positions to draw something at so it wraps across the tile edges. */
const wrap = (x: number, r: number) => [x, ...(x + r > TILE ? [x - TILE] : []), ...(x - r < 0 ? [x + TILE] : [])];

/** Shared filters and gradients (rendered once, referenced by id from every scene). */
export function Defs() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        {/* Wobbly, hand-painted edges */}
        <filter id="lp-paint" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="lp-paint-soft" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="lp-blur-s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id="lp-blur-m" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id="lp-blur-l" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
        <radialGradient id="lp-bloom"><stop offset="0" stopColor="#fff6d8" stopOpacity="0.95" /><stop offset="0.25" stopColor="#ffd98f" stopOpacity="0.55" /><stop offset="1" stopColor="#ffb56b" stopOpacity="0" /></radialGradient>
        <radialGradient id="lp-warm"><stop offset="0" stopColor="#ffe2a0" stopOpacity="0.9" /><stop offset="0.45" stopColor="#ffb04d" stopOpacity="0.35" /><stop offset="1" stopColor="#ff9a3d" stopOpacity="0" /></radialGradient>
        <radialGradient id="lp-bloom-pink" cx="0.4" cy="0.35"><stop offset="0" stopColor="#fff0f6" /><stop offset="0.45" stopColor="#ff9cc6" /><stop offset="1" stopColor="#e2477f" /></radialGradient>
        <radialGradient id="lp-bloom-white" cx="0.4" cy="0.35"><stop offset="0" stopColor="#ffffff" /><stop offset="0.5" stopColor="#fff3d6" /><stop offset="1" stopColor="#e9c98f" /></radialGradient>
        <radialGradient id="lp-bloom-orange" cx="0.4" cy="0.35"><stop offset="0" stopColor="#fff1c9" /><stop offset="0.5" stopColor="#ffb347" /><stop offset="1" stopColor="#e8701f" /></radialGradient>
        <radialGradient id="lp-bloom-lilac" cx="0.4" cy="0.35"><stop offset="0" stopColor="#fbf2ff" /><stop offset="0.5" stopColor="#c9a6ff" /><stop offset="1" stopColor="#8a5ad8" /></radialGradient>
        <linearGradient id="lp-hoodie" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b9afec" /><stop offset="1" stopColor="#8576cf" /></linearGradient>
        <linearGradient id="lp-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8f5c3e" /><stop offset="1" stopColor="#b77c57" /></linearGradient>
      </defs>
    </svg>
  );
}

/* ---------- Sky ---------- */

export function Sky() {
  return (
    <svg viewBox="0 0 1600 900" className="lp-fill" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="lp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d79a0" /><stop offset="0.28" stopColor="#97bfc3" /><stop offset="0.5" stopColor="#f5dba6" /><stop offset="0.68" stopColor="#fbb97c" /><stop offset="1" stopColor="#f39a6c" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#lp-sky)" />
      {/* soft painted clouds */}
      <g filter="url(#lp-paint)" opacity="0.75">
        {[[180, 140, 170, 34], [420, 110, 120, 24], [760, 170, 210, 30], [1080, 120, 150, 26], [1380, 190, 190, 30], [560, 250, 140, 20]].map(([x, y, w, h], i) => (
          <g key={i}>
            <ellipse cx={x} cy={y} rx={w} ry={h} fill="#ffe3c8" opacity="0.7" />
            <ellipse cx={x! - w! * 0.25} cy={y! - 10} rx={w! * 0.55} ry={h! * 0.8} fill="#fff4e2" opacity="0.8" />
            <ellipse cx={x} cy={y! + 12} rx={w! * 0.8} ry={h! * 0.45} fill="#f1a58c" opacity="0.5" />
          </g>
        ))}
      </g>
      {/* the low sun and its bloom */}
      <circle cx="1250" cy="420" r="520" fill="url(#lp-bloom)" />
      <circle cx="1250" cy="420" r="200" fill="url(#lp-bloom)" />
      <circle cx="1250" cy="420" r="50" fill="#fffaf0" />
    </svg>
  );
}

/** Light shafts from the sun (static, screen-blended). */
export function Rays() {
  const beams = [[-30, 120, 0.5], [-20, 70, 0.38], [-10, 140, 0.45], [0, 60, 0.32], [10, 110, 0.4], [22, 80, 0.3]];
  return (
    <svg viewBox="0 0 1600 900" className="lp-fill lp-rays" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="lp-ray" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#fff2cf" stopOpacity="0.9" /><stop offset="1" stopColor="#fff2cf" stopOpacity="0" /></linearGradient>
      </defs>
      <g filter="url(#lp-blur-m)">
        {beams.map(([a, w, o], i) => (
          <g key={i} transform={`rotate(${a} 1250 420)`} className="lp-ray" style={{ animationDelay: `${i * 0.7}s` }}>
            <polygon points={`1250,420 -400,${420 - w!} -400,${420 + w!}`} fill="url(#lp-ray)" opacity={o} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ---------- Parallax tiles ---------- */

function Tile({ h, children, filter = "lp-paint" }: { h: number; children: ReactNode; filter?: string }) {
  return (
    <svg viewBox={`0 0 ${TILE} ${h}`} width={TILE} height={h} aria-hidden className="block shrink-0">
      <g filter={filter ? `url(#${filter})` : undefined}>{children}</g>
    </svg>
  );
}

export function FarHills() {
  return (
    <Tile h={320}>
      <path d="M0 150 C 220 90 400 70 600 120 S 950 190 1150 120 S 1450 80 1600 150 L1600 320 L0 320Z" fill="#8fb0ad" />
      <path d="M0 200 C 250 160 420 150 640 190 S 1000 230 1220 180 S 1480 170 1600 200 L1600 320 L0 320Z" fill="#7aa29a" />
      <path d="M0 150 C 220 90 400 70 600 120 S 950 190 1150 120 S 1450 80 1600 150" fill="none" stroke="#f6d6a0" strokeWidth="5" opacity="0.55" />
    </Tile>
  );
}

const trees = (() => {
  const r = rng(11);
  const out: { x: number; y: number; s: number; kind: "round" | "tall" }[] = [];
  for (let x = 20; x < TILE; x += 70 + r() * 90) out.push({ x, y: 210 + r() * 40, s: 0.7 + r() * 0.6, kind: r() < 0.28 ? "tall" : "round" });
  return out;
})();

export function TreeLine() {
  return (
    <Tile h={360}>
      <rect x="0" y="250" width={TILE} height="110" fill="#2f5a44" />
      {trees.flatMap((t, i) => wrap(t.x, 90 * t.s).map((x) => (
        <g key={`${i}-${x}`} transform={`translate(${x} ${t.y}) scale(${t.s})`}>
          <rect x="-5" y="-10" width="10" height="70" fill="#3a2b20" />
          {t.kind === "tall" ? (
            <>
              <path d="M0 -200 C 34 -150 40 -60 30 10 L -30 10 C -40 -60 -34 -150 0 -200Z" fill="#2d5640" />
              <path d="M6 -190 C 34 -140 36 -60 28 0 L 10 0 C 18 -70 18 -140 6 -190Z" fill="#5f8d55" opacity="0.8" />
              <path d="M14 -170 C 30 -130 32 -80 28 -30 L 22 -30 C 24 -80 22 -130 10 -170Z" fill="#d9c873" opacity="0.5" />
            </>
          ) : (
            <>
              <circle cx="-38" cy="-40" r="46" fill="#2c533f" />
              <circle cx="30" cy="-46" r="52" fill="#335f47" />
              <circle cx="-4" cy="-92" r="56" fill="#3a6a4b" />
              <circle cx="16" cy="-104" r="36" fill="#6c9a57" opacity="0.85" />
              <circle cx="44" cy="-62" r="26" fill="#78a75c" opacity="0.75" />
              <circle cx="30" cy="-112" r="26" fill="#c9cf72" opacity="0.55" />
              <circle cx="58" cy="-72" r="16" fill="#e3d47e" opacity="0.45" />
            </>
          )}
        </g>
      )))}
    </Tile>
  );
}

const meadowBits = (() => {
  const r = rng(23);
  const bushes = Array.from({ length: 16 }, () => ({ x: r() * TILE, y: 120 + r() * 120, s: 0.6 + r() * 0.8 }));
  const dots = Array.from({ length: 240 }, () => ({ x: r() * TILE, y: 90 + r() * 280, c: ["#ffd1e4", "#fff6dc", "#ffcf6a", "#f58bb7"][Math.floor(r() * 4)]!, s: 1.5 + r() * 2.6 }));
  return { bushes, dots };
})();

export function Meadow() {
  return (
    <Tile h={380}>
      <defs>
        <linearGradient id="lp-meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9c464" /><stop offset="0.5" stopColor="#7aa64b" /><stop offset="1" stopColor="#557f3a" /></linearGradient>
      </defs>
      <path d="M0 90 C 300 40 520 60 800 100 S 1300 50 1600 90 L1600 380 L0 380Z" fill="url(#lp-meadow)" />
      <ellipse cx="420" cy="150" rx="260" ry="40" fill="#e2dd86" opacity="0.5" />
      <ellipse cx="1180" cy="170" rx="300" ry="46" fill="#e7df8c" opacity="0.45" />
      {meadowBits.bushes.flatMap((b, i) => wrap(b.x, 70 * b.s).map((x) => (
        <g key={`${i}-${x}`} transform={`translate(${x} ${b.y}) scale(${b.s})`}>
          <ellipse cx="0" cy="0" rx="60" ry="34" fill="#4c7a3a" />
          <ellipse cx="12" cy="-10" rx="38" ry="20" fill="#86b15a" opacity="0.8" />
        </g>
      )))}
      {meadowBits.dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} fill={d.c} />)}
    </Tile>
  );
}

const beds = (() => {
  const r = rng(41);
  const kinds = ["pink", "white", "orange", "pink", "lilac", "white"] as const;
  const out: { x: number; y: number; w: number; kind: (typeof kinds)[number]; blooms: { x: number; y: number; r: number }[] }[] = [];
  for (let x = 40; x < TILE; x += 110 + r() * 80) {
    const w = 80 + r() * 70;
    out.push({ x, y: 120 + r() * 30, w, kind: kinds[Math.floor(r() * kinds.length)]!, blooms: Array.from({ length: 9 }, () => ({ x: (r() - 0.5) * w * 1.6, y: -10 - r() * 50, r: 9 + r() * 9 })) });
  }
  return out;
})();

/** Flower bushes like a market stall: glowing blooms with little scribbles. */
export function FlowerBeds() {
  return (
    <Tile h={210} filter="lp-paint-soft">
      {beds.flatMap((b, i) => wrap(b.x, b.w + 30).map((x) => (
        <g key={`${i}-${x}`} transform={`translate(${x} ${b.y})`}>
          <ellipse cx="0" cy="10" rx={b.w} ry="44" fill="#2f5b39" />
          <ellipse cx="10" cy="-4" rx={b.w * 0.8} ry="30" fill="#467a44" />
          {b.blooms.map((bl, j) => (
            <g key={j}>
              <circle cx={bl.x} cy={bl.y} r={bl.r} fill={`url(#lp-bloom-${b.kind})`} />
              <path d={`M${bl.x - bl.r * 0.5} ${bl.y} q ${bl.r * 0.25} -${bl.r * 0.5} ${bl.r * 0.5} 0 t ${bl.r * 0.5} 0`} fill="none" stroke="#7a2a45" strokeOpacity="0.2" strokeWidth="1.4" />
            </g>
          ))}
        </g>
      )))}
    </Tile>
  );
}

const pebbles = (() => {
  const r = rng(77);
  return {
    stones: Array.from({ length: 70 }, () => ({ x: r() * TILE, y: 50 + r() * 120, rx: 3 + r() * 6 })),
    tufts: Array.from({ length: 60 }, () => ({ x: r() * TILE, h: 14 + r() * 22 })),
  };
})();

export function PathTile() {
  return (
    <Tile h={185} filter="lp-paint-soft">
      <defs>
        <linearGradient id="lp-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e2ae7b" /><stop offset="0.5" stopColor="#c48352" /><stop offset="1" stopColor="#9a5d38" /></linearGradient>
      </defs>
      <path d="M0 22 C 400 10 800 34 1200 18 S 1500 20 1600 22 L1600 185 L0 185Z" fill="url(#lp-path)" />
      <path d="M0 80 C 400 74 900 90 1600 80" fill="none" stroke="#f1c493" strokeWidth="6" opacity="0.5" />
      <path d="M0 130 C 500 124 1000 140 1600 130" fill="none" stroke="#f1c493" strokeWidth="5" opacity="0.35" />
      {pebbles.stones.map((s, i) => <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.rx * 0.55} fill="#8c5534" opacity="0.5" />)}
      {pebbles.tufts.flatMap((t, i) => wrap(t.x, 12).map((x) => (
        <path key={`${i}-${x}`} d={`M${x - 8} 28 Q ${x - 4} ${28 - t.h} ${x} ${24 - t.h} M${x} 28 Q ${x + 2} ${26 - t.h} ${x + 7} ${30 - t.h} M${x + 6} 28 Q ${x + 10} ${30 - t.h * 0.7} ${x + 14} ${26 - t.h * 0.6}`}
          fill="none" stroke="#5f8f3e" strokeWidth="3" strokeLinecap="round" />
      )))}
    </Tile>
  );
}

const fg = (() => {
  const r = rng(91);
  const out: { x: number; h: number; bloom: boolean; c: string }[] = [];
  for (let x = 60; x < TILE; x += 260 + r() * 320) out.push({ x, h: 120 + r() * 90, bloom: r() < 0.7, c: ["pink", "orange", "white"][Math.floor(r() * 3)]! });
  return out;
})();

/** Near foreground: big, out-of-focus grass and blooms that sweep past the lens. */
export function Foreground() {
  return (
    <Tile h={210} filter="lp-blur-s">
      {fg.flatMap((f, i) => wrap(f.x, 80).map((x) => (
        <g key={`${i}-${x}`}>
          <path d={`M${x - 40} 210 Q ${x - 30} ${210 - f.h} ${x - 6} ${200 - f.h} Q ${x - 14} ${210 - f.h * 0.5} ${x - 10} 210Z`} fill="#1f3d28" />
          <path d={`M${x} 210 Q ${x + 18} ${200 - f.h} ${x + 50} ${190 - f.h * 0.9} Q ${x + 24} ${210 - f.h * 0.4} ${x + 16} 210Z`} fill="#2a4d31" />
          <path d={`M${x + 30} 210 Q ${x + 34} ${210 - f.h * 0.7} ${x + 60} ${200 - f.h * 0.6}`} fill="none" stroke="#2a4d31" strokeWidth="8" strokeLinecap="round" />
          {f.bloom && <>
            <circle cx={x - 6} cy={196 - f.h} r="26" fill={`url(#lp-bloom-${f.c})`} />
            <circle cx={x + 50} cy={186 - f.h * 0.9} r="18" fill={`url(#lp-bloom-${f.c})`} opacity="0.9" />
          </>}
        </g>
      )))}
    </Tile>
  );
}

/* ---------- Cottage (600 × 500, ground at y 480; the glowing right window is at 380, 340) ---------- */

export const COTTAGE_WINDOW = { x: 380, y: 340 };

export function Cottage() {
  const bloom = (cx: number, cy: number, n: number, seed: number) => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => {
      const x = cx + (r() - 0.5) * 90, y = cy + (r() - 0.5) * 50, s = 7 + r() * 7;
      return <circle key={i} cx={x} cy={y} r={s} fill="url(#lp-bloom-pink)" />;
    });
  };
  return (
    <svg viewBox="0 0 600 500" width="600" height="500" aria-hidden className="block">
      <defs>
        <linearGradient id="lp-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c9b894" /><stop offset="0.6" stopColor="#efe2c6" /><stop offset="1" stopColor="#f8ebcf" /></linearGradient>
        <linearGradient id="lp-roof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9e432f" /><stop offset="1" stopColor="#d06a45" /></linearGradient>
        <linearGradient id="lp-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff2c4" /><stop offset="1" stopColor="#ffae4a" /></linearGradient>
      </defs>
      <g filter="url(#lp-paint-soft)">
        {/* side lean-to */}
        <rect x="462" y="300" width="110" height="180" fill="#dccdae" />
        <path d="M452 306 L 586 284 L 590 304 L 456 326Z" fill="#a84a33" />
        {/* chimney */}
        <rect x="372" y="104" width="38" height="90" fill="#8d6a54" />
        <rect x="366" y="98" width="50" height="12" fill="#6e4f3d" />
        {/* walls */}
        <rect x="70" y="236" width="400" height="244" fill="url(#lp-wall)" />
        {[[120, 270, 30], [210, 440, 40], [410, 260, 26], [330, 450, 34]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r! * 0.5} fill="#bfae8a" opacity="0.35" />)}
        {/* roof */}
        <path d="M34 256 L 270 84 L 506 256 Z" fill="url(#lp-roof)" />
        {[120, 150, 180, 210, 240].map((y, i) => <path key={i} d={`M${270 - (y - 84) * 1.36} ${y} Q 270 ${y + 10} ${270 + (y - 84) * 1.36} ${y}`} fill="none" stroke="#7d2f20" strokeWidth="3" opacity="0.45" />)}
        <path d="M28 256 L 512 256 L 506 270 L 34 270Z" fill="#7a3324" />
        <path d="M270 84 L 506 256" stroke="#f2b07a" strokeWidth="5" opacity="0.6" />
        {/* attic window */}
        <circle cx="270" cy="192" r="28" fill="#5b3a2a" />
        <circle cx="270" cy="192" r="22" fill="url(#lp-glass)" />
        <path d="M248 192 H292 M270 170 V214" stroke="#5b3a2a" strokeWidth="4" />
        {/* windows */}
        {[[104, 300], [338, 300]].map(([x, y], i) => (
          <g key={i}>
            <rect x={x! - 8} y={y! - 8} width="100" height="100" rx="6" fill="#5b3a2a" />
            <rect x={x} y={y} width="84" height="84" rx="3" fill="url(#lp-glass)" />
            <path d={`M${x! + 42} ${y} V${y! + 84} M${x} ${y! + 42} H${x! + 84}`} stroke="#5b3a2a" strokeWidth="5" />
            <rect x={x! - 14} y={y! + 90} width="112" height="10" rx="3" fill="#8a6247" />
            <path d={`M${x! - 4} ${y! - 2} Q ${x! + 20} ${y! + 40} ${x! - 6} ${y! + 86}`} fill="#b45a49" opacity="0.8" />
          </g>
        ))}
        {/* door */}
        <path d="M228 480 L 228 380 Q 228 334 266 334 Q 304 334 304 380 L 304 480Z" fill="#2c6a6c" />
        <path d="M236 480 L 236 384 Q 236 344 266 344 Q 296 344 296 384 L 296 480" fill="none" stroke="#1c4b4d" strokeWidth="4" />
        <circle cx="292" cy="418" r="4" fill="#f2c45a" />
        <rect x="210" y="476" width="112" height="10" rx="3" fill="#a99780" />
        {/* door lamp */}
        <rect x="318" y="360" width="12" height="20" rx="3" fill="#3b2a1f" />
        <circle cx="324" cy="384" r="7" fill="#ffe7a6" />
        {/* bougainvillea over the door and left corner */}
        <ellipse cx="266" cy="330" rx="70" ry="26" fill="#2f5b3a" />
        <ellipse cx="86" cy="250" rx="40" ry="80" fill="#2f5b3a" />
        {bloom(266, 322, 16, 5)}
        {bloom(86, 260, 14, 9)}
        {/* pots */}
        {[[196, 464], [340, 464]].map(([x, y], i) => (
          <g key={i}>
            <path d={`M${x! - 16} ${y} L ${x! + 16} ${y} L ${x! + 12} ${y! + 18} L ${x! - 12} ${y! + 18}Z`} fill="#c1663f" />
            <ellipse cx={x} cy={y! - 14} rx="20" ry="18" fill="#4f8a45" />
            <circle cx={x! + 6} cy={y! - 22} r="6" fill="#ffcf5a" />
          </g>
        ))}
      </g>
      {/* string lights along the eave */}
      <path d="M40 272 Q 150 300 270 280 Q 390 300 500 272" fill="none" stroke="#3a2a20" strokeWidth="2" />
      {Array.from({ length: 13 }, (_, i) => {
        // Points on the two sagging spans of the wire (quadratic Béziers).
        const t = i / 12, first = t <= 0.5, u = first ? t * 2 : (t - 0.5) * 2;
        const [a, c, b] = first ? [[40, 272], [150, 300], [270, 280]] : [[270, 280], [390, 300], [500, 272]];
        const q = (k: 0 | 1) => (1 - u) * (1 - u) * a![k]! + 2 * (1 - u) * u * c![k]! + u * u * b![k]!;
        return <circle key={i} className="lp-bulb" cx={q(0)} cy={q(1) + 5} r="4" fill="#ffe9a8" style={{ animationDelay: `${(i % 5) * 0.4}s` }} />;
      })}
      {/* window glow (fades in with dusk) */}
      <g className="lp-cottage-glow">
        <circle cx="146" cy="342" r="120" fill="url(#lp-warm)" />
        <circle cx="380" cy="342" r="130" fill="url(#lp-warm)" />
        <circle cx="270" cy="192" r="70" fill="url(#lp-warm)" />
        <circle cx="324" cy="384" r="50" fill="url(#lp-warm)" />
        <ellipse cx="300" cy="490" rx="260" ry="30" fill="url(#lp-warm)" />
      </g>
      {/* chimney smoke */}
      {[0, 1, 2, 3].map((i) => <circle key={i} className="lp-smoke" cx="391" cy="92" r="14" fill="#efe6dc" style={{ animationDelay: `${i * 1.1}s` }} />)}
    </svg>
  );
}

/* ---------- Bicycle: a classic black roadster (wheel centres 110,300 and 338,300; r 88) ---------- */

export type BikeRefs = { rear?: (n: SVGGElement | null) => void; front?: (n: SVGGElement | null) => void };

function Wheel({ cx, gref }: { cx: number; gref?: ((n: SVGGElement | null) => void) | undefined }) {
  return (
    <g>
      <circle cx={cx} cy="300" r="88" fill="none" stroke="#141418" strokeWidth="10" />
      <circle cx={cx} cy="300" r="80" fill="none" stroke="#b9bcc4" strokeWidth="3" />
      <g ref={gref}>
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2;
          return <line key={i} x1={cx + Math.cos(a) * 6} y1={300 + Math.sin(a) * 6} x2={cx + Math.cos(a + 0.35) * 79} y2={300 + Math.sin(a + 0.35) * 79} stroke="#d2d4da" strokeWidth="1.3" />;
        })}
        <circle cx={cx + 60} cy="300" r="3" fill="#e8c35a" />
      </g>
      <circle cx={cx} cy="300" r="8" fill="#c7c9cf" stroke="#6b6e75" strokeWidth="2" />
      <path d={`M${cx + 30} 216 A 88 88 0 0 1 ${cx + 84} 270`} fill="none" stroke="#ffd79a" strokeWidth="3" opacity="0.7" />
    </g>
  );
}

export function Bicycle({ refs, basket = true }: { refs?: BikeRefs; basket?: boolean }) {
  const tube = { stroke: "#17171c", strokeWidth: 9, strokeLinecap: "round" as const };
  const stripe = { stroke: "#caa65c", strokeWidth: 1.4, opacity: 0.8 };
  return (
    <g>
      <Wheel cx={110} gref={refs?.rear} />
      <Wheel cx={338} gref={refs?.front} />
      {/* mudguards */}
      <path d="M 26 272 A 92 92 0 0 1 196 250" fill="none" stroke="#17171c" strokeWidth="7" />
      <path d="M 262 236 A 92 92 0 0 1 428 284" fill="none" stroke="#17171c" strokeWidth="7" />
      {/* rear carrier with a crate and a little plant */}
      <path d="M80 222 L 192 212 M86 222 L 110 300 M150 216 L 110 300" stroke="#a6a9b0" strokeWidth="3.5" fill="none" />
      <rect x="84" y="182" width="70" height="36" rx="3" fill="#c48a52" />
      <path d="M84 194 H154 M84 206 H154" stroke="#8d5c33" strokeWidth="2" />
      <path d="M104 184 Q 96 156 84 150 M112 184 Q 116 150 132 140 M120 184 Q 140 162 150 162" stroke="#4f8a45" strokeWidth="6" strokeLinecap="round" fill="none" />
      {/* frame */}
      <line x1="188" y1="186" x2="212" y2="318" {...tube} />
      <line x1="190" y1="192" x2="312" y2="182" {...tube} />
      <line x1="316" y1="196" x2="212" y2="318" {...tube} />
      <line x1="212" y1="318" x2="110" y2="300" {...tube} strokeWidth={7} />
      <line x1="192" y1="200" x2="110" y2="300" {...tube} strokeWidth={7} />
      <line x1="196" y1="190" x2="306" y2="181" {...stripe} />
      <line x1="308" y1="200" x2="218" y2="306" {...stripe} />
      {/* head tube and fork */}
      <line x1="312" y1="172" x2="318" y2="210" {...tube} strokeWidth={12} />
      <path d="M318 206 Q 326 262 338 300" fill="none" stroke="#17171c" strokeWidth="8" strokeLinecap="round" />
      {/* rod brakes */}
      <path d="M296 152 L 324 214 M300 186 L 130 214" stroke="#9a9ca3" strokeWidth="2" fill="none" />
      {/* closed chain case */}
      <path d="M186 306 L 120 290 Q 102 294 102 304 Q 104 316 120 316 L 190 336 Q 242 346 240 316 Q 238 290 212 290 Q 196 292 186 306Z" fill="#1b1b20" />
      <path d="M190 330 L 122 312" {...stripe} />
      {/* seat post and sprung leather saddle */}
      <line x1="188" y1="186" x2="184" y2="166" stroke="#a6a9b0" strokeWidth="6" />
      <circle cx="166" cy="170" r="5" fill="none" stroke="#a6a9b0" strokeWidth="2.5" />
      <circle cx="198" cy="170" r="5" fill="none" stroke="#a6a9b0" strokeWidth="2.5" />
      <path d="M148 160 Q 178 146 216 156 Q 208 170 182 170 Q 158 170 148 160Z" fill="#6b3f25" />
      <path d="M156 158 Q 180 150 206 156" stroke="#a86a3f" strokeWidth="2" fill="none" />
      {/* stem, swept-back bars, bell */}
      <line x1="312" y1="176" x2="310" y2="150" stroke="#a6a9b0" strokeWidth="6" />
      <path d="M310 150 Q 300 134 278 140 L 262 146" fill="none" stroke="#b9bcc4" strokeWidth="5" strokeLinecap="round" />
      <line x1="262" y1="146" x2="276" y2="141" stroke="#1d1d22" strokeWidth="8" strokeLinecap="round" />
      <circle cx="300" cy="144" r="6" fill="#d9dbe0" stroke="#8e9198" strokeWidth="1.5" />
      {basket && (
        <g>
          <path d="M320 150 L 376 150 L 370 198 L 326 198Z" fill="#c9955b" />
          <path d="M322 162 H374 M324 174 H372 M325 186 H371 M336 150 V198 M350 150 V198 M362 150 V198" stroke="#9a6a38" strokeWidth="1.6" />
          <path d="M320 150 L 376 150" stroke="#8a5c2e" strokeWidth="4" />
          {[[332, 140, "pink"], [348, 132, "white"], [362, 142, "orange"], [342, 146, "lilac"], [356, 148, "pink"]].map(([x, y, c], i) => (
            <g key={i}><line x1={x as number} y1={(y as number) + 6} x2={(x as number) - 2} y2="156" stroke="#4f8a45" strokeWidth="2.5" /><circle cx={x as number} cy={y as number} r="9" fill={`url(#lp-bloom-${c})`} /></g>
          ))}
        </g>
      )}
    </g>
  );
}

/* ---------- The guy's head in profile, facing right (centred on 0,0; r ≈ 34) ---------- */

const hair: [number, number, number][] = [[-16, -30, 15], [0, -38, 16], [16, -34, 14], [-28, -14, 14], [-22, -42, 12], [-6, -48, 13], [10, -46, 12], [26, -24, 11], [-30, 2, 11], [-18, -2, 10], [30, -34, 9]];

export function ProfileHead() {
  return (
    <g>
      <path d="M-30 -2 Q -32 -34 0 -36 Q 30 -36 34 -8 L 40 6 Q 42 10 36 12 L 34 20 Q 32 32 16 34 L -4 36 Q -26 32 -30 -2Z" fill="#a8714f" />
      <path d="M34 -8 L 40 6 Q 42 10 36 12 L 34 20 Q 32 32 16 34" fill="none" stroke="#ffcf96" strokeWidth="3" opacity="0.8" />
      <ellipse cx="-4" cy="2" rx="7" ry="9" fill="#8b5a3d" />
      <rect x="-8" y="4" width="5" height="10" rx="2.5" fill="#f5f5f2" />
      <ellipse cx="22" cy="-4" rx="2.8" ry="3.4" fill="#1d1512" />
      <circle cx="23" cy="-4" r="8.5" fill="none" stroke="#2a2220" strokeWidth="2" />
      <line x1="14.5" y1="-5" x2="0" y2="-4" stroke="#2a2220" strokeWidth="2" />
      <path d="M15 -16 Q 23 -20 31 -15" fill="none" stroke="#1d1512" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 19 Q 31 23 36 17" fill="none" stroke="#5b2f22" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="18" cy="12" rx="5" ry="3" fill="#e0806a" opacity="0.35" />
      <g className="lp-hair">
        {hair.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#1b1412" />)}
        {[[2, -44, 5], [-14, -36, 4], [18, -40, 4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#4b3a33" />)}
      </g>
    </g>
  );
}

/* ---------- Rider: legs pedal by inverse kinematics; the story sets the refs ---------- */

export type RiderRefs = {
  rear: SVGGElement | null; front: SVGGElement | null; body: SVGGElement | null; head: SVGGElement | null;
  legN: SVGPathElement | null; legF: SVGPathElement | null; shinN: SVGPathElement | null; shinF: SVGPathElement | null;
  shoeN: SVGGElement | null; shoeF: SVGGElement | null; crankN: SVGLineElement | null; crankF: SVGLineElement | null;
  pedN: SVGRectElement | null; pedF: SVGRectElement | null;
};
export const BB = { x: 212, y: 318 }, CRANK = 36, HIP = { x: 182, y: 150 }, THIGH = 94, SHIN = 102;

function Shoe({ gref, dim }: { gref: (n: SVGGElement | null) => void; dim?: boolean }) {
  return (
    <g ref={gref}>
      <path d="M-12 -8 Q 0 -14 14 -10 L 30 -2 Q 36 4 30 9 L -12 9 Q -16 0 -12 -8Z" fill={dim ? "#d7d3ca" : "#f6f3ec"} />
      <path d="M-14 6 H32" stroke={dim ? "#b9b4a8" : "#d9d3c4"} strokeWidth="4" />
      <path d="M4 -10 L 12 -2" stroke="#6fae7a" strokeWidth="3" />
    </g>
  );
}

export function Rider({ set }: { set: <K extends keyof RiderRefs>(k: K) => (n: RiderRefs[K]) => void }) {
  return (
    <svg viewBox="0 -130 450 530" width="450" height="530" aria-hidden className="block overflow-visible">
      <ellipse cx="226" cy="392" rx="190" ry="14" fill="#3b2a14" opacity="0.35" filter="url(#lp-blur-s)" />
      {/* far leg + crank (behind the frame) */}
      <g opacity="0.92">
        <path ref={set("legF")} stroke="#b19c78" strokeWidth="30" strokeLinecap="round" fill="none" />
        <path ref={set("shinF")} stroke="#b19c78" strokeWidth="24" strokeLinecap="round" fill="none" />
        <Shoe gref={set("shoeF")} dim />
      </g>
      <line ref={set("crankF")} stroke="#2a2a30" strokeWidth="7" strokeLinecap="round" />
      <rect ref={set("pedF")} width="22" height="7" rx="2" fill="#2a2a30" />
      <Bicycle refs={{ rear: set("rear"), front: set("front") }} />
      <line ref={set("crankN")} stroke="#3a3a42" strokeWidth="8" strokeLinecap="round" />
      <rect ref={set("pedN")} width="24" height="8" rx="2" fill="#3a3a42" />
      <g ref={set("body")}>
        {/* far arm */}
        <path d="M214 76 Q 252 100 266 142" stroke="#7d6fc6" strokeWidth="24" strokeLinecap="round" fill="none" />
        {/* hoodie */}
        <path d="M146 152 Q 140 92 182 62 Q 208 44 238 52 Q 264 64 264 96 Q 266 130 238 148 L 206 162 Q 168 170 146 152Z" fill="url(#lp-hoodie)" />
        <path d="M182 62 Q 196 44 214 50 Q 200 66 186 74Z" fill="#7d6fc6" />
        <path d="M264 96 Q 266 130 238 148" fill="none" stroke="#ffd7a0" strokeWidth="4" opacity="0.65" />
        <path d="M236 70 L 240 102 M230 72 L 232 104" stroke="#f5f2ff" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M160 140 Q 190 152 230 140" stroke="#7d6fc6" strokeWidth="3" fill="none" opacity="0.6" />
        {/* neck + head */}
        <path d="M222 54 L 226 34" stroke="#8b5a3d" strokeWidth="16" strokeLinecap="round" />
        <g ref={set("head")}><g transform="translate(236 -6)"><ProfileHead /></g></g>
        {/* near arm, hand on the grip */}
        <path d="M226 74 Q 262 96 270 140" stroke="url(#lp-hoodie)" strokeWidth="26" strokeLinecap="round" fill="none" />
        <path d="M262 128 L 276 136" stroke="#8576cf" strokeWidth="26" strokeLinecap="round" />
        <circle cx="274" cy="146" r="9" fill="#a8714f" />
      </g>
      {/* near leg */}
      <path ref={set("legN")} stroke="#d7c4a3" strokeWidth="32" strokeLinecap="round" fill="none" />
      <path ref={set("shinN")} stroke="#d7c4a3" strokeWidth="26" strokeLinecap="round" fill="none" />
      <Shoe gref={set("shoeN")} />
    </svg>
  );
}

/** Two-bone IK: the knee for a hip and an ankle, bending forward. */
export function knee(hx: number, hy: number, fx: number, fy: number) {
  const dx = fx - hx, dy = fy - hy;
  const d = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 0.5);
  const a = Math.atan2(dy, dx);
  const b = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))));
  return { x: hx + Math.cos(a - b) * THIGH, y: hy + Math.sin(a - b) * THIGH };
}

/* ---------- Butterfly ---------- */

export function Butterfly() {
  return (
    <svg viewBox="-30 -24 60 48" width="60" height="48" aria-hidden className="block overflow-visible">
      <g className="lp-wing lp-wing-l">
        <path d="M0 0 C -10 -22 -30 -20 -26 -4 C -24 6 -10 4 0 0Z" fill="#ff8fb8" />
        <path d="M0 0 C -12 6 -22 18 -12 20 C -4 20 -2 8 0 0Z" fill="#ffb86b" />
      </g>
      <g className="lp-wing lp-wing-r">
        <path d="M0 0 C 10 -22 30 -20 26 -4 C 24 6 10 4 0 0Z" fill="#ff8fb8" />
        <path d="M0 0 C 12 6 22 18 12 20 C 4 20 2 8 0 0Z" fill="#ffb86b" />
      </g>
      <ellipse cx="0" cy="2" rx="2.2" ry="10" fill="#3a2430" />
    </svg>
  );
}
