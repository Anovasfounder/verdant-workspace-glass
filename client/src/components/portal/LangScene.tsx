"use client";
import type { LangScene as Scene } from "@/data/lee-languages";

/*
 * The little landmark the profile menu shows for Lee's language (from the reference: Mt Fuji for
 * Japanese, a mosque for Turkish). Flat shapes only, drawn here; kites drift over it unless motion
 * is reduced (lang-scene.css). Decorative: hidden from screen readers.
 */
const STONE = "oklch(0.78 0.05 60)", STONE_D = "oklch(0.66 0.06 50)", MARBLE = "oklch(0.96 0.01 90)", MARBLE_D = "oklch(0.86 0.02 250)";

function Landmark({ scene }: { scene: Scene }) {
  switch (scene) {
    case "gate": // India Gate
      return <g>
        <rect x="44" y="14" width="32" height="40" fill={STONE} />
        <rect x="42" y="10" width="36" height="5" fill={STONE_D} />
        <rect x="48" y="6" width="24" height="4" fill={STONE} />
        <path d="M53 54V34a7 7 0 0 1 14 0v20z" fill="oklch(0.42 0.05 250)" />
        <rect x="44" y="20" width="32" height="2" fill={STONE_D} />
      </g>;
    case "taj": // Taj Mahal
      return <g>
        <rect x="40" y="34" width="40" height="20" fill={MARBLE} />
        <path d="M46 34c0-12 28-12 28 0z" fill={MARBLE} /><path d="M60 15v7" stroke={MARBLE_D} strokeWidth="1.2" />
        <path d="M48 34c0-9 6-14 12-14s12 5 12 14z" fill={MARBLE} stroke={MARBLE_D} strokeWidth=".6" />
        <path d="M55 54V44a5 5 0 0 1 10 0v10z" fill={MARBLE_D} />
        {[32, 86].map((x) => <g key={x}><rect x={x} y="22" width="3" height="32" fill={MARBLE} /><circle cx={x + 1.5} cy="21" r="2.4" fill={MARBLE} /></g>)}
      </g>;
    case "gateway": // Gateway of India
      return <g>
        <rect x="40" y="22" width="40" height="32" fill="oklch(0.8 0.06 75)" />
        <path d="M52 54V36a8 8 0 0 1 16 0v18z" fill="oklch(0.45 0.06 240)" />
        {[40, 50, 66, 76].map((x) => <g key={x}><rect x={x} y="14" width="4" height="9" fill="oklch(0.8 0.06 75)" /><path d={`M${x} 14l2-4 2 4z`} fill="oklch(0.7 0.07 60)" /></g>)}
        <rect x="40" y="22" width="40" height="2" fill="oklch(0.7 0.07 60)" />
      </g>;
    case "gopuram": // a South Indian temple tower
      return <g>
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={40 + i * 3} y={50 - i * 7} width={40 - i * 6} height="7" fill={i % 2 ? "oklch(0.72 0.1 45)" : "oklch(0.78 0.09 60)"} />)}
        <path d="M55 15c0-5 10-5 10 0z" fill="oklch(0.7 0.12 40)" /><circle cx="60" cy="9" r="1.6" fill="oklch(0.8 0.13 85)" />
        <path d="M56 57V49a4 4 0 0 1 8 0v8z" fill="oklch(0.42 0.06 30)" />
      </g>;
    case "charminar": // Charminar
      return <g>
        <rect x="42" y="28" width="36" height="26" fill="oklch(0.84 0.04 70)" />
        <path d="M51 54V42a9 9 0 0 1 18 0v12z" fill="oklch(0.45 0.05 250)" />
        {[40, 77].map((x) => <g key={x}><rect x={x} y="12" width="3.5" height="42" fill="oklch(0.84 0.04 70)" /><path d={`M${x - .5} 12c0-4 4.5-4 4.5 0z`} fill="oklch(0.76 0.05 60)" /><rect x={x - .5} y="28" width="4.5" height="1.5" fill="oklch(0.74 0.05 60)" /></g>)}
        <rect x="42" y="28" width="36" height="2" fill="oklch(0.74 0.05 60)" />
      </g>;
    case "howrah": // Howrah Bridge
      return <g stroke="oklch(0.5 0.04 240)" strokeWidth="1.2" fill="none">
        <path d="M8 44h104" strokeWidth="2" />
        <path d="M34 44V18M86 44V18M34 18Q60 34 86 18M8 44Q22 30 34 18M112 44Q98 30 86 18" />
        {[42, 50, 58, 66, 74].map((x) => <path key={x} d={`M${x} 44V${24 + Math.abs(x - 58) * .3}`} strokeWidth=".7" />)}
        <path d="M34 18l8 26M86 18l-8 26" strokeWidth=".7" />
      </g>;
  }
}

export function LangScene({ scene }: { scene: Scene }) {
  return (
    <svg className="lang-scene" viewBox="0 0 120 64" aria-hidden="true">
      <defs>
        <linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="oklch(0.93 0.04 230)" /><stop offset="1" stopColor="oklch(0.96 0.03 70)" /></linearGradient>
      </defs>
      <rect width="120" height="64" fill="url(#ls-sky)" className="ls-sky" />
      <circle cx="98" cy="14" r="6" fill="oklch(0.9 0.09 75)" className="ls-sun" />
      <Landmark scene={scene} />
      <rect y={scene === "howrah" ? 46 : 54} width="120" height="18" fill={scene === "howrah" || scene === "gateway" ? "oklch(0.78 0.06 230)" : "oklch(0.8 0.07 140)"} />
      <g className="ls-kite ls-kite-a"><path d="M18 12l4-5 4 5-4 5z" fill="oklch(0.7 0.17 25)" /><path d="M22 17q-2 6 2 10" stroke="oklch(0.55 0.05 60)" strokeWidth=".5" fill="none" /></g>
      <g className="ls-kite ls-kite-b"><path d="M104 28l3-4 3 4-3 4z" fill="oklch(0.78 0.14 85)" /><path d="M107 32q2 5-1 8" stroke="oklch(0.55 0.05 60)" strokeWidth=".5" fill="none" /></g>
      <path className="ls-bird" d="M8 26q2-2 4 0q2-2 4 0" stroke="oklch(0.4 0.03 250)" strokeWidth=".7" fill="none" />
    </svg>
  );
}
