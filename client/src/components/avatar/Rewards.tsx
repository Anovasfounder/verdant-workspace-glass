import { useId, type CSSProperties } from "react";
import { flameFor, type Tier } from "@/data/rewards";

/**
 * Streak flame and revenue medal, drawn like glossy stickers (keep their colours in both
 * themes, like the avatar). Only transform and opacity animate (styles.css → "Rewards").
 * `still` stops every loop (thumbnails, locked medals). Small sizes drop the glow, rays and
 * sparkles so they stay crisp in the top bar.
 */

/* ---------- Flame (viewBox 0 0 100 120, base at y 112) ---------- */

const OUTER = [
  // 0 · a drop leaning right
  "M60 8 C57 28 84 48 84 76 C84 97 69 112 50 112 C31 112 16 97 16 76 C16 50 46 36 60 8Z",
  // 1 · a drop whose tip curls over
  "M66 6 C52 14 56 30 68 42 C79 53 86 63 86 78 C86 98 70 112 50 112 C30 112 14 98 14 78 C14 54 34 40 44 26 C50 17 57 10 66 6Z",
  // 2 · a flame with a tongue on each side
  "M58 4 C68 20 58 30 66 42 C70 37 72 31 71 24 C82 36 88 54 88 75 C88 97 71 112 50 112 C29 112 12 97 12 76 C12 62 17 52 25 44 C25 52 29 58 34 61 C31 40 42 22 58 4Z",
  // 3 · a tall flame with an S-curl tip
  "M50 2 C64 6 70 18 62 29 C58 35 60 40 66 42 C71 37 73 31 72 25 C85 38 90 56 90 76 C90 98 72 112 50 112 C28 112 10 98 10 76 C10 62 15 51 23 43 C23 51 27 57 33 60 C29 45 36 33 44 25 C51 18 55 11 50 2Z",
];
const INNER = [
  "M52 56 C56 70 68 78 68 91 C68 101 60 108 50 108 C40 108 32 101 32 91 C32 78 46 72 52 56Z",
  "M56 58 C53 68 62 74 65 84 C68 98 60 107 50 107 C40 107 33 100 33 91 C33 81 40 75 45 67 C47 74 51 72 56 58Z",
  "M58 50 C55 62 66 70 68 84 C70 99 61 108 50 108 C39 108 30 100 30 89 C30 79 36 72 40 66 C41 73 45 76 48 77 C46 66 50 58 58 50Z",
  "M54 44 C60 54 52 60 58 68 C61 64 63 60 63 56 C69 64 71 74 71 86 C71 99 62 108 50 108 C38 108 29 100 29 88 C29 79 33 72 38 67 C38 73 41 77 45 78 C42 64 47 53 54 44Z",
];
// The bright heart: a dot for the first stages, then a little crown.
const CORE = [
  "M50 80 C54 87 60 91 60 97 C60 102 56 105 50 105 C44 105 40 102 40 97 C40 91 46 87 50 80Z",
  "M44 86 C44 79 52 77 55 72 C55 79 61 83 61 92 C61 100 56 105 50 105 C43 105 39 100 39 95 C39 91 41 88 44 86Z",
  "M50 105 C42 105 37 100 37 94 C37 90 38 87 40 85 L44 92 L46 80 L50 90 L55 78 L57 91 L61 86 C62 88 63 91 63 94 C63 100 58 105 50 105Z",
  "M50 106 C41 106 35 101 35 94 C35 89 37 85 39 83 L44 91 L45 76 L50 88 L56 74 L57 90 L62 83 C64 86 65 90 65 94 C65 101 59 106 50 106Z",
];

export function Flame({ streak, size = 24, still, className = "", label }: { streak: number; size?: number | string; still?: boolean; className?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  const look = flameFor(streak);
  const shape = Math.min(look.stage, 3);
  const small = typeof size === "number" && size < 32;
  const off = streak < 1;
  const [base, mid, tip] = off ? ["#D9D6E2", "#B5B1C4", "#9F9AB2"] : look.outer;
  const [light, deep] = off ? ["#F4F2F8", "#CFCBDB"] : look.inner;
  return (
    <svg viewBox="0 0 100 120" width={size} height={typeof size === "number" ? size * 1.2 : undefined} style={typeof size === "string" ? { width: size, height: "auto" } : undefined}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      className={`rw-flame overflow-visible ${still || off ? "rw-still" : ""} ${className}`} data-stage={look.stage}>
      <defs>
        <linearGradient id={`${uid}o`} x1="0" y1="1" x2="0.15" y2="0">
          <stop offset="0" stopColor={base} /><stop offset="0.5" stopColor={mid} /><stop offset="1" stopColor={tip} />
        </linearGradient>
        <linearGradient id={`${uid}i`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={light} /><stop offset="1" stopColor={deep} />
        </linearGradient>
        <radialGradient id={`${uid}g`} cx="0.5" cy="0.85" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!small && !off && look.stage >= 2 && (
        <g className="rw-embers" fill={look.inner[1]}>
          <circle className="rw-ember" cx="16" cy="34" r="3" />
          <circle className="rw-ember" cx="86" cy="26" r="2.6" style={{ animationDelay: "0.9s" } as CSSProperties} />
          <circle className="rw-ember" cx="40" cy="6" r="2" style={{ animationDelay: "1.6s" } as CSSProperties} />
        </g>
      )}
      <g className="rw-fl-body">
        <path d={OUTER[shape]} fill="#1B1026" stroke="#1B1026" strokeWidth={small ? 10 : 8} strokeLinejoin="round" />
        <path d={OUTER[shape]} fill={`url(#${uid}o)`} />
        <path d={OUTER[shape]} fill={`url(#${uid}g)`} />
        {/* gloss on the left shoulder */}
        <path d="M27 70 C27 60 32 52 38 46" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="4.5" strokeLinecap="round" />
      </g>
      <g className="rw-fl-core">
        <path d={INNER[shape]} fill={`url(#${uid}i)`} />
        <path d={CORE[shape]} fill={light} />
      </g>
    </svg>
  );
}

/* ---------- Medal (viewBox 0 0 120 132; coin centre 60,56) ---------- */

const C = { x: 60, y: 56 };
function scallops(r: number, amp: number, n = 12) {
  const pt = (a: number, rr: number) => `${(C.x + rr * Math.cos(a)).toFixed(2)} ${(C.y + rr * Math.sin(a)).toFixed(2)}`;
  let d = `M${pt(-Math.PI / 2, r)}`;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const a1 = a0 + (2 * Math.PI) / n;
    d += ` Q${pt((a0 + a1) / 2, r + amp * 2)} ${pt(a1, r)}`;
  }
  return `${d}Z`;
}
const ROSETTE = scallops(25, 3.6);
function star(r: number, inner: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? inner : r;
    return `${i ? "L" : "M"}${(C.x + rr * Math.cos(a)).toFixed(2)} ${(C.y + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ") + "Z";
}
const STAR = star(10.5, 4.6);
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 14, w = 0.09;
  const p = (ang: number, r: number) => `${(C.x + r * Math.cos(ang)).toFixed(1)} ${(C.y + r * Math.sin(ang)).toFixed(1)}`;
  return `M${p(a - w, 30)} L${p(a, 84)} L${p(a + w, 30)}Z`;
}).join(" ");
const SPARKLE = "M0 -7 C0.8 -1.6 1.6 -0.8 7 0 C1.6 0.8 0.8 1.6 0 7 C-0.8 1.6 -1.6 0.8 -7 0 C-1.6 -0.8 -0.8 -1.6 0 -7Z";
const SPARKS: [number, number, number, number][] = [[10, 24, 1, 0], [108, 18, 0.8, 0.7], [112, 92, 0.9, 1.3], [8, 96, 0.6, 1.9], [96, 120, 0.5, 2.4]];

export function Medal({ tier, size = 48, still, locked, className = "", label }: { tier: Tier; size?: number | string; still?: boolean; locked?: boolean; className?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  const small = typeof size === "number" && size < 40;
  const fancy = !small && !locked;
  const g = (id: string) => `url(#${uid}${id})`;
  const grey = (c: [string, string]): [string, string] => (locked ? ["#D8D7E0", "#A9A7B8"] : c);
  const rim = grey(tier.rim), face = grey(tier.face), core = grey(tier.core), ribbon = tier.ribbon ? grey(tier.ribbon) : null;
  return (
    <svg viewBox="0 0 120 132" width={size} height={typeof size === "number" ? size * 1.1 : undefined}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      className={`rw-medal overflow-visible ${still || locked ? "rw-still" : ""} ${locked ? "rw-locked" : ""} ${className}`} data-tier={tier.id}
      {...(tier.glow ? { "data-glow": "" } : {})} style={{ ...(typeof size === "string" ? { width: size, height: "auto" } : {}), "--rw-glow": tier.glow ?? rim[1] } as CSSProperties}>
      <defs>
        <linearGradient id={`${uid}r`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={rim[0]} /><stop offset="1" stopColor={rim[1]} /></linearGradient>
        <linearGradient id={`${uid}f`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={face[0]} /><stop offset="1" stopColor={face[1]} /></linearGradient>
        <linearGradient id={`${uid}c`} x1="0.3" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor={core[0]} /><stop offset="1" stopColor={core[1]} /></linearGradient>
        <linearGradient id={`${uid}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#E6E3F3" /></linearGradient>
        {ribbon && <linearGradient id={`${uid}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={ribbon[0]} /><stop offset="1" stopColor={ribbon[1]} /></linearGradient>}
        {tier.glow && <radialGradient id={`${uid}g`}><stop offset="0.35" stopColor={tier.glow} stopOpacity="0.7" /><stop offset="1" stopColor={tier.glow} stopOpacity="0" /></radialGradient>}
        <radialGradient id={`${uid}y`} cx={C.x} cy={C.y} r="84" gradientUnits="userSpaceOnUse"><stop offset="0.3" className="rw-ray" stopOpacity="0.55" /><stop offset="1" className="rw-ray" stopOpacity="0" /></radialGradient>
        <clipPath id={`${uid}k`}><circle cx={C.x} cy={C.y} r="46" /></clipPath>
      </defs>

      {fancy && tier.glow && <>
        <circle className="rw-glow" cx={C.x} cy={C.y} r="78" fill={g("g")} />
        <g className="rw-rays"><path d={RAYS} fill={g("y")} /></g>
      </>}

      {/* ribbon tails, behind the coin */}
      {ribbon && (tier.tails === 2 ? (
        <g>
          <path d="M44 84 L30 128 L41 121 L48 131 L62 88Z" fill={g("b")} />
          <path d="M76 84 L90 128 L79 121 L72 131 L58 88Z" fill={g("b")} />
          <path d="M47 92 L39 118 L43 116 L53 94Z M73 92 L81 118 L77 116 L67 94Z" fill="#fff" fillOpacity="0.45" />
        </g>
      ) : (
        <g>
          <path d="M38 80 L38 128 L60 116 L82 128 L82 80Z" fill={g("b")} />
          <path d="M52 80 L52 121.5 L60 116 L68 121.5 L68 80Z" fill="#fff" fillOpacity="0.75" />
        </g>
      ))}

      {small && <circle cx={C.x} cy={C.y} r="52" className="rw-halo" />}
      <circle cx={C.x} cy={C.y} r="46" fill={g("r")} />
      <circle cx={C.x} cy={C.y} r="40" fill={g("f")} />
      <circle cx={C.x} cy={C.y} r="40" fill="none" stroke="#1a0b2e" strokeOpacity="0.16" strokeWidth="2" />
      {/* rosette: soft shadow, white scallops, coloured centre, star */}
      <path d={ROSETTE} fill="#1a0b2e" fillOpacity="0.16" transform="translate(0 2.5)" />
      <path d={ROSETTE} fill={g("w")} />
      <circle cx={C.x} cy={C.y} r="18" fill={g("c")} />
      <circle cx={C.x} cy={C.y} r="18" fill="none" stroke="#1a0b2e" strokeOpacity="0.12" strokeWidth="1.5" />
      <path d={STAR} fill="#fff" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      {/* gloss and a passing shine */}
      <path d="M24 46 A37 37 0 0 1 72 19" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" />
      {fancy && (
        <g clipPath={g("k")}>
          <rect className="rw-shine" x="-20" y="-10" width="16" height="140" fill="#fff" fillOpacity="0.38" transform="rotate(20 60 56)" />
        </g>
      )}

      {fancy && tier.sparkles && SPARKS.map(([x, y, s, d], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path className="rw-spark" d={SPARKLE} fill="#fff" style={{ animationDelay: `${d}s` }} />
        </g>
      ))}
    </svg>
  );
}
