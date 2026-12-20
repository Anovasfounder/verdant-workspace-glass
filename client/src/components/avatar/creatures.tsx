import type { CSSProperties, ReactNode } from "react";
import { tone, type AvatarMood, type CreatureId } from "@/data/avatars";
import { INK, sparkle, useUid } from "./parts";

/*
 * Creatures: original, flat, graphic characters on a transparent background
 * (spec: .claude/skills/avatars/SKILL.md → Creatures). Two families:
 *
 *   shapes  a bold flat shape (bolt, drop, moon, burst, noodle, jelly bean, leaf, cloud) with a
 *           darker outline and offset edge, and googly eyes that follow the pointer
 *   blocks  a rounded square with block eyes and a mouth, each with its own resting attitude
 *
 * Both share the mood engine with the people: they blink, look at the pointer, grin while you type,
 * get ₹ eyes in money mode, cheer, nap and sneeze.
 */

type Phase = "ah" | "choo";
type Pal = readonly [string, string, string];
type Pt = readonly [number, number];

type ShapeArt = {
  kind: "shape";
  /** the filled outline */
  d?: string;
  /** or a thick stroked line (the noodle) */
  line?: { d: string; w: number };
  eyes: readonly [Pt, Pt];
  r: number;
  mouth: Pt;
  /** a few lines on the body (the leaf's vein) */
  marks?: (dark: string) => ReactNode;
};

type BlockArt = {
  kind: "block";
  /** eye boxes: x, y, w, h (left eye; the right one is given too, so they can differ) */
  eyes: readonly [readonly [number, number, number, number], readonly [number, number, number, number]];
  brows?: "flat" | "angry" | "lazy";
  rest: "smile" | "flat" | "smirk" | "o" | "grin" | "meh";
};

type Art = ShapeArt | BlockArt;

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** A star with soft points (the burst). */
function burst(cx: number, cy: number, inner: number, outer: number, n: number) {
  const p = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const b = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    d += (i ? " L" : "M") + p(a, outer) + " L" + p(b, inner);
  }
  return d + "Z";
}

export const CREATURES: Record<CreatureId, Art> = {
  zap: { kind: "shape", d: "M122 16 L46 114 L92 114 L76 184 L156 80 L108 80 L130 16Z", eyes: [[84, 98], [115, 90]], r: 14, mouth: [100, 118] },
  drop: { kind: "shape", d: "M100 20 C124 60 158 92 158 128 C158 162 132 184 100 184 C68 184 42 162 42 128 C42 92 76 60 100 20Z", eyes: [[78, 120], [122, 120]], r: 18, mouth: [100, 152] },
  moon: { kind: "shape", d: "M118 24 C70 22 30 58 30 108 C30 152 66 182 110 182 C140 182 162 168 174 146 C120 160 82 124 86 82 C88 56 100 36 118 24Z", eyes: [[58, 100], [85, 130]], r: 15, mouth: [96, 158] },
  burst: { kind: "shape", d: burst(100, 102, 56, 84, 13), eyes: [[80, 96], [120, 96]], r: 18, mouth: [100, 128] },
  noodle: { kind: "shape", line: { d: "M34 128 C46 66 88 62 96 108 C104 152 140 154 150 104 C156 76 170 66 180 70", w: 38 }, eyes: [[50, 92], [80, 84]], r: 14, mouth: [66, 112] },
  bean: { kind: "shape", d: "M58 46 C100 16 172 34 172 98 C172 160 124 180 98 152 C82 134 64 156 44 136 C22 112 26 70 58 46Z", eyes: [[88, 84], [128, 80]], r: 18, mouth: [110, 118] },
  leaf: {
    kind: "shape", d: "M34 172 C30 92 86 30 172 26 C176 110 118 172 34 172Z", eyes: [[94, 98], [126, 76]], r: 15, mouth: [118, 112],
    marks: (dark) => <path d="M42 164 C76 130 112 96 150 50" fill="none" stroke={dark} strokeWidth={4} strokeLinecap="round" opacity=".55" />,
  },
  cloud: { kind: "shape", d: "M48 160 C22 160 18 126 42 116 C36 84 70 66 92 82 C100 54 144 54 150 86 C176 80 192 110 172 128 C192 140 182 162 160 160Z", eyes: [[82, 114], [120, 114]], r: 16, mouth: [102, 140] },

  beam: { kind: "block", eyes: [[50, 56, 40, 40], [110, 56, 40, 40]], rest: "smile" },
  stack: { kind: "block", eyes: [[52, 44, 34, 60], [114, 44, 34, 60]], rest: "flat" },
  wonk: { kind: "block", eyes: [[46, 50, 50, 50], [118, 64, 30, 30]], rest: "smirk" },
  meh: { kind: "block", eyes: [[46, 66, 48, 26], [106, 66, 48, 26]], brows: "lazy", rest: "meh" },
  grit: { kind: "block", eyes: [[50, 62, 40, 36], [110, 62, 40, 36]], brows: "angry", rest: "flat" },
  chomp: { kind: "block", eyes: [[50, 50, 38, 38], [112, 50, 38, 38]], brows: "flat", rest: "grin" },
};

/** Moods whose eyes are drawn as lines instead of open eyes. */
const lineEyes = (mood: AvatarMood, phase: Phase) => mood === "sleepy" || mood === "celebrate" || (mood === "sneeze" && phase === "choo");

/** A creature, posed for the mood. No backdrop: the page shows through. */
export function Creature({ id, pal, mood, phase }: { id: CreatureId; pal: Pal; mood: AvatarMood; phase: Phase }) {
  const art = CREATURES[id];
  const m = pal[0];
  const dark = tone(m, -0.32);
  return (
    <g className="av-bob"><g className="av-hop"><g className="av-tilt">
      <g className="av-p-head"><g className="av-breathe">
        {art.kind === "shape" ? <Shape art={art} m={m} dark={dark} mood={mood} phase={phase} /> : <Block art={art} m={m} mood={mood} phase={phase} />}
      </g></g>
    </g></g></g>
  );
}

/* ================= Shapes ================= */

function Shape({ art, m, dark, mood, phase }: { art: ShapeArt; m: string; dark: string; mood: AvatarMood; phase: Phase }) {
  const body = art.line ? (
    <>
      <path d={art.line.d} fill="none" stroke={dark} strokeWidth={art.line.w} strokeLinecap="round" transform="translate(3 4)" />
      <path d={art.line.d} fill="none" stroke={dark} strokeWidth={art.line.w + 6} strokeLinecap="round" />
      <path d={art.line.d} fill="none" stroke={m} strokeWidth={art.line.w} strokeLinecap="round" />
    </>
  ) : (
    <>
      <path d={art.d} fill={dark} stroke={dark} strokeWidth={6} strokeLinejoin="round" transform="translate(3 4)" />
      <path d={art.d} fill={m} stroke={dark} strokeWidth={5} strokeLinejoin="round" />
    </>
  );
  const talk = mood !== "idle";
  return (
    <>
      {body}
      <g className="av-p-hair">{art.marks?.(dark)}</g>
      <g className="av-p-face">
        {art.eyes.map(([x, y], i) => <GooglyEye key={i} x={x} y={y} r={art.r} side={i ? 1 : -1} lid={m} mood={mood} phase={phase} />)}
        {talk && <Mouth x={art.mouth[0]} y={art.mouth[1]} s={art.r / 9} mood={mood} phase={phase} />}
        {mood === "sleepy" && <circle cx={art.mouth[0] + art.r} cy={art.mouth[1]} r={art.r * 0.5} className="av-bubble" fill="#E8F6FF" fillOpacity=".7" stroke="#9CD3FF" strokeWidth="1" />}
      </g>
    </>
  );
}

function GooglyEye({ x, y, r, side, lid, mood, phase }: { x: number; y: number; r: number; side: -1 | 1; lid: string; mood: AvatarMood; phase: Phase }) {
  const uid = useUid();
  const k = r * 0.8;
  const line = (d: string) => <path d={d} fill="none" stroke={INK} strokeWidth={r * 0.32} strokeLinecap="round" strokeLinejoin="round" />;
  if (lineEyes(mood, phase)) {
    return (
      <g transform={`translate(${x} ${y})`}>
        {mood === "sleepy" ? line(`M${-k} 0 C${-k / 2} ${k * 0.5} ${k / 2} ${k * 0.5} ${k} 0`)
          : mood === "celebrate" ? line(`M${-k} ${k * 0.35} C${-k / 2} ${-k * 0.6} ${k / 2} ${-k * 0.6} ${k} ${k * 0.35}`)
          : line(side < 0 ? `M${-k * 0.7} ${-k * 0.6} L${k * 0.6} 0 L${-k * 0.7} ${k * 0.6}` : `M${k * 0.7} ${-k * 0.6} L${-k * 0.6} 0 L${k * 0.7} ${k * 0.6}`)}
      </g>
    );
  }
  const wide = mood === "wake";
  const pupil = wide ? r * 0.38 : r * 0.56;
  const ry = r * 1.08;
  return (
    <g transform={`translate(${x} ${y}) ${wide ? "scale(1.15)" : ""}`}>
      <ellipse rx={r} ry={ry} fill="#fff" />
      <clipPath id={`${uid}-g${side}${x}`}><ellipse rx={r} ry={ry} /></clipPath>
      <g clipPath={`url(#${uid}-g${side}${x})`}>
        <g className="av-look">
          {mood === "paying" ? (
            <g className="av-coin-eye">
              <circle r={r * 0.78} fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth="1" />
              <text y={r * 0.38} textAnchor="middle" fontSize={r * 1.1} fontWeight="900" fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ) : (
            <>
              <circle cx={r * 0.12} cy={r * 0.1} r={pupil} fill={INK} />
              <circle cx={r * 0.12 - pupil * 0.35} cy={r * 0.1 - pupil * 0.38} r={pupil * 0.3} fill="#fff" />
              {mood === "typing" && <path d={sparkle(r * 0.12, r * 0.1, pupil * 0.7)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        <rect x={-r - 1} y={-ry - 1} width={r * 2 + 2} height={ry * 2 + 2} fill={lid}
          className={mood === "sneeze" ? "av-lid-half" : "av-lid"} style={{ "--lid": 0 } as CSSProperties} />
      </g>
    </g>
  );
}

/* ================= Blocks ================= */

const BLOCK = rr(26, 26, 148, 148, 26);

function Block({ art, m, mood, phase }: { art: BlockArt; m: string; mood: AvatarMood; phase: Phase }) {
  const raise = mood === "hello" || mood === "wake" || mood === "typing" ? -6 : mood === "sleepy" ? 3 : 0;
  return (
    <>
      <path d={BLOCK} fill={m} />
      <g className="av-p-face">
        {art.eyes.map((e, i) => <BlockEye key={i} box={e} side={i ? 1 : -1} lid={m} mood={mood} phase={phase} />)}
        {art.brows && !lineEyes(mood, phase) && art.eyes.map(([x, y, w], i) => {
          const tilt = art.brows === "angry" ? (i ? -14 : 14) : art.brows === "lazy" ? (i ? 6 : -4) : 0;
          const t = mood === "thinking" && i ? -20 : mood === "paying" ? (i ? -10 : 10) : tilt;
          return <rect key={i} x={x - 2} y={y - 16 + raise} width={w + 4} height={8} rx={2} fill={INK} transform={`rotate(${t} ${x + w / 2} ${y - 12})`} />;
        })}
        {mood === "idle" ? <RestMouth kind={art.rest} /> : <Mouth x={100} y={136} s={2.3} mood={mood} phase={phase} />}
        {mood === "sleepy" && <circle cx={128} cy={134} r={8} className="av-bubble" fill="#E8F6FF" fillOpacity=".75" stroke="#9CD3FF" strokeWidth="1.4" />}
      </g>
    </>
  );
}

function BlockEye({ box: [x, y, w, h], side, lid, mood, phase }: { box: readonly [number, number, number, number]; side: -1 | 1; lid: string; mood: AvatarMood; phase: Phase }) {
  const uid = useUid();
  const cx = x + w / 2, cy = y + h / 2;
  const k = Math.min(w, 34) / 2;
  const line = (d: string) => <path d={d} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />;
  if (lineEyes(mood, phase)) {
    return (
      <g transform={`translate(${cx} ${cy})`}>
        {mood === "sleepy" ? line(`M${-k} 2 L${k} 2`)
          : mood === "celebrate" ? line(`M${-k} 6 C${-k / 2} ${-10} ${k / 2} ${-10} ${k} 6`)
          : line(side < 0 ? `M${-k * 0.8} -12 L${k * 0.7} 0 L${-k * 0.8} 12` : `M${k * 0.8} -12 L${-k * 0.7} 0 L${k * 0.8} 12`)}
      </g>
    );
  }
  const r = Math.min(8, w / 4);
  const pw = Math.max(12, w * 0.48), ph = Math.max(12, Math.min(h * 0.56, pw * 1.3));
  const small = mood === "wake" ? 0.65 : 1;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={r} fill="#fff" />
      <clipPath id={`${uid}-b${side}`}><rect x={x} y={y} width={w} height={h} rx={r} /></clipPath>
      <g clipPath={`url(#${uid}-b${side})`}>
        <g className="av-look">
          {mood === "paying" ? (
            <text x={cx} y={cy + h * 0.22} textAnchor="middle" fontSize={Math.min(w, h) * 0.8} fontWeight="900" fill={INK} fontFamily="system-ui, sans-serif" className="av-coin-eye">₹</text>
          ) : (
            <>
              <rect x={cx - (pw * small) / 2 + w * 0.08} y={cy - (ph * small) / 2 + h * 0.08} width={pw * small} height={ph * small} rx={4} fill={INK} />
              {mood === "typing" && <path d={sparkle(cx + w * 0.08, cy + h * 0.08, pw * 0.32)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} fill={lid}
          className={mood === "sneeze" ? "av-lid-half" : "av-lid"} style={{ "--lid": 0 } as CSSProperties} />
      </g>
    </g>
  );
}

function RestMouth({ kind }: { kind: BlockArt["rest"] }) {
  const s = (d: string) => <path d={d} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />;
  switch (kind) {
    case "smile": return s("M82 132 C92 146 108 146 118 132");
    case "flat": return s("M84 138 L116 138");
    case "smirk": return s("M84 140 C98 142 110 138 120 128");
    case "o": return <ellipse cx="100" cy="138" rx="8" ry="9" fill={INK} />;
    case "meh": return s("M88 140 L114 136");
    case "grin": return <path d="M74 126 C90 130 110 130 126 126 C124 150 76 150 74 126Z" fill={INK} stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
  }
}

/* ================= Mouths (any mood but idle) ================= */

function Mouth({ x, y, s, mood, phase }: { x: number; y: number; s: number; mood: AvatarMood; phase: Phase }) {
  const uid = useUid();
  const inside = INK;
  const stroke = (d: string, w = 2.6) => <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const open = (d: string, tongue: boolean) => (
    <g>
      <path d={d} fill={inside} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      {tongue && (
        <>
          <clipPath id={`${uid}-m${x}`}><path d={d} /></clipPath>
          <ellipse cx="0" cy="6" rx="4.4" ry="3" fill="#FF7FA3" clipPath={`url(#${uid}-m${x})`} />
        </>
      )}
    </g>
  );
  let body: ReactNode;
  switch (mood === "sneeze" ? phase : mood) {
    case "hello": body = open("M-7 -2 C-3 0 3 0 7 -2 C6 6 -6 6 -7 -2Z", true); break;
    case "typing": body = open("M-8 -2.5 C-3 0 3 0 8 -2.5 C7 8 -7 8 -8 -2.5Z", true); break;
    case "celebrate": body = open("M-10 -3 C-4 0 4 0 10 -3 C9 11 -9 11 -10 -3Z", true); break;
    case "paying": body = (
      <g>
        <path d="M-9 -2 C-3 0.5 3 0.5 9 -2 C7 5.5 -7 5.5 -9 -2Z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M-7 0.9 L7 0.9" stroke={INK} strokeWidth="1" opacity=".6" />
      </g>
    ); break;
    case "thinking": body = stroke("M-6 1 C-3.5 -1.5 -1 2.5 2 0.5 C4 -1 5 -0.5 7 -1.5"); break;
    case "sleepy": body = <ellipse cx="0" cy="1" rx="2.4" ry="2" fill={inside} />; break;
    case "wake": body = <ellipse cx="0" cy="1" rx="3.6" ry="4.6" fill={inside} />; break;
    case "ah": body = <ellipse cx="0" cy="2" rx="4.2" ry="5.4" fill={inside} />; break;
    case "choo": body = stroke("M-7 1 L-3.5 -1.5 L0 1 L3.5 -1.5 L7 1"); break;
    default: body = null;
  }
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{body}</g>;
}
