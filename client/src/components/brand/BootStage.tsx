import { Lee } from "./Brand";

/*
 * The entrance shown while a page loads (root layout, CSS only, before any JS runs): a dark
 * stage under a soft spotlight, Lee and a bold "quicklee" between two pixel laurels that grow
 * in and light up, and one glint across the letters. styles.css → `.boot-loader`.
 * The first load in a tab plays it in full; reloads in the same tab get a short version
 * (THEME_BOOT sets data-boot="quick"). Reduced motion shows nothing.
 */

const U = 5; // one pixel of the laurel
/** One laurel (the left one; the right is mirrored): a stem bowing outwards like "(", with leaves on both sides. */
function laurelLeaves() {
  const leaves: { x: number; y: number; w: number; h: number; i: number }[] = [];
  const stem: { x: number; y: number }[] = [];
  const at = (t: number) => ({ x: Math.round((46 - 30 * Math.sin(Math.PI * t * 0.9)) / U) * U, y: Math.round((150 - 140 * t) / U) * U });
  for (let s = 0; s <= 40; s++) {
    const p = at(s / 40);
    if (!stem.some((q) => q.x === p.x && q.y === p.y)) stem.push(p);
  }
  for (let i = 0; i < 6; i++) {
    const p = at(0.14 + i * 0.155);
    const o = i === 5 ? 0 : 1; // the top leaf points straight up
    // outer leaf: a fat pixel leaf leaning out and up
    leaves.push({ x: p.x - 4 * U * o, y: p.y - U, w: 3 * U, h: U, i }, { x: p.x - 5 * U * o, y: p.y - 2 * U, w: 3 * U, h: U, i }, { x: p.x - 5 * U * o + U, y: p.y - 3 * U, w: U, h: U, i });
    // inner leaf, smaller, leaning in and up
    if (i < 5) leaves.push({ x: p.x + U, y: p.y - 2 * U, w: 2 * U, h: U, i }, { x: p.x + 2 * U, y: p.y - 3 * U, w: 2 * U, h: U, i });
    else leaves.push({ x: p.x - U, y: p.y - 3 * U, w: 2 * U, h: 2 * U, i }, { x: p.x, y: p.y - 4 * U, w: U, h: U, i });
  }
  return { stem, leaves };
}
const LAUREL = laurelLeaves();

function Laurel({ side }: { side: "l" | "r" }) {
  return (
    <svg viewBox="0 0 64 160" className={`boot-laurel boot-laurel-${side}`} shapeRendering="crispEdges" aria-hidden>
      <defs>
        <linearGradient id={`boot-lg-${side}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3EE08F" /><stop offset=".5" stopColor="#7CF5B0" /><stop offset="1" stopColor="#E2FF7A" />
        </linearGradient>
      </defs>
      <g fill={`url(#boot-lg-${side})`}>
        <g className="boot-stem">{LAUREL.stem.map((p) => <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width={U} height={U} />)}</g>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i} className="boot-leaf" style={{ ["--i" as string]: i }}>
            {LAUREL.leaves.filter((l) => l.i === i).map((l) => <rect key={`${l.x}-${l.y}`} x={l.x} y={l.y} width={l.w} height={l.h} />)}
          </g>
        ))}
      </g>
    </svg>
  );
}

export function BootStage() {
  return (
    <div aria-hidden className="boot-loader">
      <div className="boot-stage">
        <Laurel side="l" />
        <div className="boot-center">
          <span className="boot-lee"><Lee mood="idle" size={92} /></span>
          <span className="boot-word"><span className="boot-glint" /></span>
        </div>
        <Laurel side="r" />
      </div>
    </div>
  );
}
