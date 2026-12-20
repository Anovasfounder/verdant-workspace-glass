import type { CSSProperties, ReactNode } from "react";
import { tone, type AvatarMood, type CreatureId } from "@/data/avatars";
import { Clay, INK, circ, ell, sparkle, useUid } from "./parts";

/*
 * Creatures: original, non-human characters (spec: .claude/skills/avatars/SKILL.md → Creatures).
 * Each one is a body (clay-shaded in its palette's main colour) plus the shared creature face, so
 * every mood the people have (nap, typing, money mode, cheer, sneeze) works the same way.
 *
 *   back   behind the body (ears, horns, tail, tentacles, antenna): moves with .av-p-ears
 *   body   the solid shape
 *   skin   marks on the body (spots, stripes): moves with .av-p-hair
 *   deco   front-of-face details (muzzle, whiskers): moves with .av-p-face
 */

type Phase = "ah" | "choo";
type Pal = readonly [string, string, string];
type Art = {
  back?: ReactNode;
  body: ReactNode;
  skin?: ReactNode;
  deco?: ReactNode;
  /** eye centres and radius */
  eyes: { lx: number; rx: number; y: number; r: number };
  mouthY: number;
  mouth?: "smile" | "cat" | "fang";
  /** the colour of the eyelid (the body, or the bot's screen) */
  lid: string;
  /** a robot screen face: glowing eyes and mouth */
  screen?: boolean;
  /** the face centre, framed in the middle at small sizes */
  focus: [number, number];
  float?: boolean;
};

const GLOW = "#7DF9FF";
const SCREEN = "#16123A";
const BLUSH = "#FF6F91";

/** A rounded rectangle as a path, so Clay can shade it. */
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** A fluffy outline: n soft bumps around a circle. */
function fuzz(cx: number, cy: number, r: number, n: number, bump: number) {
  const p = (a: number, rad: number) => `${(cx + Math.cos(a) * rad).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    d += (i ? "" : `M${p(a0, r)}`) + ` Q${p(a1, r + bump * 1.8)} ${p(a2, r)}`;
  }
  return d + "Z";
}
const FUZZ = fuzz(100, 130, 68, 30, 5);
const FUZZ_BELLY = fuzz(100, 182, 34, 16, 3.5);

const TENTACLES = [
  "M58 136 C44 156 40 176 54 190",
  "M76 142 C70 164 70 186 82 200",
  "M92 144 C90 170 96 190 90 208",
  "M108 144 C110 170 104 190 110 208",
  "M124 142 C130 164 130 186 118 200",
  "M142 136 C156 156 160 176 146 190",
];

export const CREATURES: Record<CreatureId, (p: Pal) => Art> = {
  // a squishy jelly bean with a single curl on top
  mochi: ([m, , a]) => ({
    body: <Clay d="M24 214 C20 132 50 60 100 60 C150 60 180 132 176 214Z" fill={m} />,
    back: <path d="M100 62 C95 46 108 38 114 47" fill="none" stroke={tone(m, -0.08)} strokeWidth={6} strokeLinecap="round" />,
    skin: (
      <>
        <ellipse cx="64" cy="96" rx="15" ry="8" transform="rotate(-38 64 96)" fill="#fff" opacity=".55" />
        <circle cx="84" cy="76" r="3.6" fill="#fff" opacity=".6" />
        <circle cx="140" cy="168" r="2.4" fill={a} opacity=".35" />
        <circle cx="150" cy="156" r="1.6" fill={a} opacity=".3" />
      </>
    ),
    eyes: { lx: 79, rx: 121, y: 114, r: 12.5 }, mouthY: 136, lid: m, focus: [100, 120],
  }),

  // a small robot with a screen for a face
  bot: ([m, s, a]) => ({
    back: (
      <>
        <g className="av-antenna">
          <path d="M100 64 L100 36" stroke={tone(m, -0.35)} strokeWidth={4} strokeLinecap="round" />
          <Clay d={circ(100, 32, 7.5)} fill={a} />
        </g>
        {[42, 158].map((x) => (
          <g key={x}>
            <Clay d={circ(x, 108, 11)} fill={tone(m, -0.22)} />
            <circle cx={x} cy={108} r={4} fill={a} />
          </g>
        ))}
      </>
    ),
    body: (
      <>
        <Clay d="M58 216 L62 172 C64 158 78 150 100 150 C122 150 136 158 138 172 L142 216Z" fill={tone(m, -0.12)} />
        <path d={rr(84, 168, 32, 20, 6)} fill={s} opacity=".9" />
        <circle cx="93" cy="178" r="3" fill={a} />
        <circle cx="107" cy="178" r="3" fill={GLOW} />
        <Clay d={rr(42, 62, 116, 94, 32)} fill={m} />
        <path d={rr(56, 76, 88, 64, 22)} fill={SCREEN} stroke={tone(m, -0.3)} strokeWidth={2.5} />
        <path d="M66 86 C80 80 118 80 134 86" fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth={5} strokeLinecap="round" />
      </>
    ),
    eyes: { lx: 82, rx: 118, y: 104, r: 9 }, mouthY: 124, lid: SCREEN, screen: true, focus: [100, 110],
  }),

  // a fluffy cloud with the sun peeking out behind
  puff: ([m]) => ({
    back: (
      <g className="av-spin">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M148 36 L148 28" stroke="#FFB627" strokeWidth={4} strokeLinecap="round" transform={`rotate(${i * 45} 148 64)`} />
        ))}
        <Clay d={circ(148, 64, 20)} fill="#FFD23F" />
      </g>
    ),
    body: <Clay d="M50 168 C26 168 20 136 44 126 C38 96 70 80 90 94 C98 70 138 68 146 96 C170 90 186 118 166 134 C186 146 178 168 156 168Z" fill={m} />,
    skin: <ellipse cx="70" cy="108" rx="12" ry="6" transform="rotate(-24 70 108)" fill="#fff" opacity=".7" />,
    eyes: { lx: 83, rx: 117, y: 124, r: 10.5 }, mouthY: 143, lid: m, focus: [100, 128], float: true,
  }),

  // a seed bean with a sprout on top
  sprout: ([m]) => ({
    back: (
      <g className="av-leaf">
        <path d="M100 68 C100 56 98 48 102 40" fill="none" stroke={tone(m, -0.35)} strokeWidth={4} strokeLinecap="round" />
        <Clay d="M100 52 C88 36 70 38 62 46 C72 56 90 58 100 52Z" fill={tone(m, -0.18)} />
        <Clay d="M102 44 C112 26 132 26 140 34 C132 46 114 50 102 44Z" fill={tone(m, 0.12)} />
      </g>
    ),
    body: <Clay d="M100 64 C146 64 168 102 166 140 C164 182 136 210 100 210 C64 210 36 182 34 140 C32 102 54 64 100 64Z" fill={m} />,
    skin: (
      <>
        <ellipse cx="100" cy="180" rx="34" ry="22" fill={tone(m, 0.4)} opacity=".55" />
        <ellipse cx="66" cy="96" rx="11" ry="6" transform="rotate(-40 66 96)" fill="#fff" opacity=".45" />
      </>
    ),
    eyes: { lx: 81, rx: 119, y: 116, r: 11.5 }, mouthY: 136, lid: m, focus: [100, 122],
  }),

  // a round cat with a swishy tail
  kit: ([m, s]) => ({
    back: (
      <>
        <path className="av-tail" d="M150 196 C184 186 192 150 172 134" fill="none" stroke={tone(m, -0.1)} strokeWidth={14} strokeLinecap="round" />
        <Clay d="M38 104 L44 40 L92 70Z" fill={m} />
        <path d="M49 91 L52 56 L80 73Z" fill="#FFB3C7" />
        <Clay d="M162 104 L156 40 L108 70Z" fill={m} />
        <path d="M151 91 L148 56 L120 73Z" fill="#FFB3C7" />
      </>
    ),
    body: <Clay d="M100 60 C150 60 174 96 174 136 C174 182 142 210 100 210 C58 210 26 182 26 136 C26 96 50 60 100 60Z" fill={m} />,
    skin: (
      <g stroke={s} strokeWidth={4} strokeLinecap="round" opacity=".35">
        <path d="M91 64 L93 78" /><path d="M100 62 L100 80" /><path d="M109 64 L107 78" />
      </g>
    ),
    deco: (
      <>
        <ellipse cx="100" cy="132" rx="22" ry="13" fill={tone(m, 0.6)} opacity=".9" />
        <path d="M95.5 123 L104.5 123 L100 128.5Z" fill="#FF7FA3" stroke={tone("#FF7FA3", -0.25)} strokeWidth={1} strokeLinejoin="round" />
        <g stroke={INK} strokeWidth={1.8} strokeLinecap="round" opacity=".45">
          <path d="M72 128 L50 123" /><path d="M72 134 L50 137" /><path d="M128 128 L150 123" /><path d="M128 134 L150 137" />
        </g>
      </>
    ),
    eyes: { lx: 78, rx: 122, y: 110, r: 11.5 }, mouthY: 132, mouth: "cat", lid: m, focus: [100, 118],
  }),

  // a friendly ghost that floats about
  boo: ([m, s]) => ({
    back: (
      <>
        <Clay d={ell(42, 130, 9, 13)} fill={tone(m, -0.06)} />
        <Clay d={ell(158, 130, 9, 13)} fill={tone(m, -0.06)} />
      </>
    ),
    body: <Clay d="M46 118 C46 78 70 50 100 50 C130 50 154 78 154 118 L154 172 C146 164 138 164 130 172 C122 180 114 180 106 172 C100 166 92 166 86 172 C78 180 70 180 62 172 C56 166 50 166 46 172Z" fill={m} />,
    skin: (
      <>
        <ellipse cx="70" cy="80" rx="12" ry="6" transform="rotate(-40 70 80)" fill="#fff" opacity=".4" />
        <path d={sparkle(152, 56, 8)} fill={s} stroke="#fff" strokeWidth={1.4} className="av-twinkle" />
      </>
    ),
    eyes: { lx: 83, rx: 117, y: 106, r: 11.5 }, mouthY: 126, lid: m, focus: [100, 112], float: true,
  }),

  // an octopus with six wiggly arms showing
  octo: ([m, s]) => ({
    back: (
      <>
        {TENTACLES.map((d, i) => (
          <g key={i} className="av-wiggle" style={{ animationDelay: `${-i * 0.37}s` } as CSSProperties}>
            <path d={d} fill="none" stroke={tone(m, -0.12)} strokeWidth={15} strokeLinecap="round" />
            <path d={d} fill="none" stroke={s} strokeWidth={3} strokeLinecap="round" strokeDasharray="0.1 9" opacity=".8" />
          </g>
        ))}
      </>
    ),
    body: <Clay d="M42 124 C38 76 66 48 100 48 C134 48 162 76 158 124 C156 142 140 150 100 150 C60 150 44 142 42 124Z" fill={m} />,
    skin: (
      <g fill={tone(m, -0.14)}>
        <circle cx="132" cy="74" r="5" /><circle cx="120" cy="60" r="3.2" /><circle cx="144" cy="92" r="2.6" />
        <ellipse cx="68" cy="76" rx="12" ry="6" transform="rotate(-36 68 76)" fill="#fff" opacity=".45" />
      </g>
    ),
    eyes: { lx: 81, rx: 119, y: 104, r: 12 }, mouthY: 126, lid: m, focus: [100, 112],
  }),

  // a fuzzy little yeti with two horns
  fuzz: ([m, s]) => ({
    back: (
      <>
        <Clay d="M64 84 C52 66 56 46 70 38 C70 54 76 68 86 76Z" fill={s} />
        <Clay d="M136 84 C148 66 144 46 130 38 C130 54 124 68 114 76Z" fill={s} />
      </>
    ),
    body: <Clay d={FUZZ} fill={m} />,
    skin: (
      <>
        <path d={FUZZ_BELLY} fill={tone(m, 0.35)} opacity=".7" />
        <ellipse cx="68" cy="96" rx="11" ry="6" transform="rotate(-40 68 96)" fill="#fff" opacity=".4" />
      </>
    ),
    eyes: { lx: 81, rx: 119, y: 118, r: 11.5 }, mouthY: 140, mouth: "fang", lid: m, focus: [100, 124],
  }),
};

/** A creature, posed for the mood. Drawn inside the avatar's 200×200 disc. */
export function Creature({ id, pal, mood, phase, small }: { id: CreatureId; pal: Pal; mood: AvatarMood; phase: Phase; small: boolean }) {
  const art = CREATURES[id](pal);
  const [fx, fy] = art.focus;
  return (
    <g transform={small ? `translate(100 100) scale(1.2) translate(${-fx} ${-fy})` : undefined}>
      <g className={art.float ? "av-float" : undefined}>
        <g className="av-bob"><g className="av-hop"><g className="av-tilt">
          <g className="av-p-head"><g className="av-breathe">
            <g className="av-p-ears">{art.back}</g>
            {art.body}
            <g className="av-p-hair">{art.skin}</g>
            <g className="av-p-face">
              {art.deco}
              <CreatureFace art={art} mood={mood} phase={phase} />
            </g>
          </g></g>
        </g></g></g>
      </g>
    </g>
  );
}

function CreatureFace({ art, mood, phase }: { art: Art; mood: AvatarMood; phase: Phase }) {
  const { lx, rx, y, r } = art.eyes;
  const blush = mood === "celebrate" || mood === "paying" ? 0.62 : mood === "hello" || mood === "typing" || mood === "wake" ? 0.5 : 0.32;
  return (
    <>
      {[lx - r * 0.55, rx + r * 0.55].map((x) => (
        <ellipse key={x} cx={x} cy={y + r * 1.25} rx={r * 0.78} ry={r * 0.44} fill={BLUSH} opacity={blush} className="av-blush" />
      ))}
      <CEye x={lx} y={y} r={r} side={-1} art={art} mood={mood} phase={phase} />
      <CEye x={rx} y={y} r={r} side={1} art={art} mood={mood} phase={phase} />
      <CMouth art={art} mood={mood} phase={phase} />
      {mood === "sleepy" && <circle cx={100 + r * 0.8} cy={art.mouthY - 1} r={r * 0.45} className="av-bubble" fill="#E8F6FF" fillOpacity=".6" stroke="#9CD3FF" strokeWidth="1" />}
    </>
  );
}

function CEye({ x, y, r, side, art, mood, phase }: { x: number; y: number; r: number; side: -1 | 1; art: Art; mood: AvatarMood; phase: Phase }) {
  const uid = useUid();
  const ink = art.screen ? GLOW : INK;
  const w = art.screen ? 3.2 : 2.8;
  const line = (d: string) => <path d={d} fill="none" stroke={ink} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const k = r * 0.75;
  const at = (child: ReactNode) => <g transform={`translate(${x} ${y})`}>{child}</g>;

  if (mood === "sleepy") return at(line(`M${-k} 0 C${-k / 2} ${k * 0.55} ${k / 2} ${k * 0.55} ${k} 0`));
  if (mood === "celebrate") return at(line(`M${-k} ${k * 0.35} C${-k / 2} ${-k * 0.6} ${k / 2} ${-k * 0.6} ${k} ${k * 0.35}`));
  if (mood === "sneeze" && phase === "choo") return at(line(side < 0 ? `M${-k * 0.7} ${-k * 0.6} L${k * 0.6} 0 L${-k * 0.7} ${k * 0.6}` : `M${k * 0.7} ${-k * 0.6} L${-k * 0.6} 0 L${k * 0.7} ${k * 0.6}`));

  const money = mood === "paying";
  const wide = mood === "wake";
  const half = mood === "sneeze" && phase === "ah";
  const lid = (
    <rect x={-r - 2} y={-r - 2} width={r * 2 + 4} height={r * 2 + 4} fill={art.lid}
      className={half ? "av-lid-half" : "av-lid"} style={{ "--lid": 0 } as CSSProperties} />
  );

  if (art.screen) {
    return at(
      <g transform={wide ? "scale(1.15)" : undefined}>
        <g className="av-look">
          {money ? (
            <text x="0" y={r * 0.7} textAnchor="middle" fontSize={r * 2} fontWeight="900" fill={GLOW} fontFamily="system-ui, sans-serif">₹</text>
          ) : wide ? (
            <circle r={r * 0.75} fill="none" stroke={GLOW} strokeWidth={3} />
          ) : (
            <>
              <rect x={-r * 0.75} y={-r * 1.2} width={r * 1.5} height={r * 2.4} rx={r * 0.75} fill={GLOW} opacity=".22" />
              <rect x={-r * 0.5} y={-r * 0.95} width={r} height={r * 1.9} rx={r * 0.5} fill={GLOW} />
              {mood === "typing" && <path d={sparkle(0, -r * 0.2, 2.6)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        {lid}
      </g>,
    );
  }

  const pupil = wide ? r * 0.46 : mood === "typing" ? r * 0.7 : r * 0.64;
  return at(
    <g transform={wide ? "scale(1.12)" : undefined}>
      <circle r={r} fill="#fff" />
      <clipPath id={`${uid}-ce${side}`}><circle r={r} /></clipPath>
      <g clipPath={`url(#${uid}-ce${side})`}>
        <circle r={r} cy={-r * 0.3} fill="#1a0b2e" opacity=".07" />
        <g className="av-look">
          {money ? (
            <g className="av-coin-eye">
              <circle r={r * 0.8} fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth="1" />
              <text x="0" y={r * 0.38} textAnchor="middle" fontSize={r * 1.1} fontWeight="900" fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ) : (
            <>
              <circle r={pupil} fill={INK} />
              <circle cx={-pupil * 0.36} cy={-pupil * 0.38} r={pupil * 0.36} fill="#fff" />
              <circle cx={pupil * 0.32} cy={pupil * 0.34} r={pupil * 0.15} fill="#fff" opacity=".85" />
              {mood === "typing" && <path d={sparkle(pupil * 0.2, 0, 2.6)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        {lid}
      </g>
      <circle r={r} fill="none" stroke={INK} strokeWidth="1.7" opacity=".85" />
    </g>,
  );
}

function CMouth({ art, mood, phase }: { art: Art; mood: AvatarMood; phase: Phase }) {
  const uid = useUid();
  const screen = !!art.screen;
  const ink = screen ? GLOW : INK;
  const inside = screen ? GLOW : "#4A1A26";
  const s = art.eyes.r / 10;
  const stroke = (d: string, w = 2.4) => <path d={d} fill="none" stroke={ink} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const open = (d: string, tongue: boolean) => (
    <g>
      <path d={d} fill={inside} fillOpacity={screen ? 0.25 : 1} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
      {tongue && !screen && (
        <>
          <clipPath id={`${uid}-cm`}><path d={d} /></clipPath>
          <ellipse cx="0" cy="6" rx="4.4" ry="3" fill="#FF7FA3" clipPath={`url(#${uid}-cm)`} />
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
        <path d="M-9 -2 C-3 0.5 3 0.5 9 -2 C7 5.5 -7 5.5 -9 -2Z" fill={screen ? "none" : "#fff"} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M-7 0.9 L7 0.9" stroke={ink} strokeWidth=".9" opacity=".6" />
      </g>
    ); break;
    case "thinking": body = stroke("M-6 1 C-3.5 -1.5 -1 2.5 2 0.5 C4 -1 5 -0.5 7 -1.5"); break;
    case "sleepy": body = <ellipse cx="0" cy="1" rx="2.4" ry="2" fill={inside} fillOpacity={screen ? 0.6 : 1} />; break;
    case "wake": body = <ellipse cx="0" cy="1" rx="3.6" ry="4.6" fill={inside} fillOpacity={screen ? 0.3 : 1} stroke={ink} strokeWidth="1.2" />; break;
    case "ah": body = open("M-4.4 2 A4.4 5.6 0 1 0 4.4 2 A4.4 5.6 0 1 0 -4.4 2Z", true); break;
    case "choo": body = stroke("M-7 1 L-3.5 -1.5 L0 1 L3.5 -1.5 L7 1"); break;
    default:
      body = art.mouth === "cat" ? stroke("M-8 -1 C-6 3 -2 3 0 0 C2 3 6 3 8 -1")
        : art.mouth === "fang" ? (
          <>
            <path d="M-5 0.6 L-3.4 4.4 L-1.8 1.2Z M5 0.6 L3.4 4.4 L1.8 1.2Z" fill="#fff" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
            {stroke("M-7 -1 C-3 3 3 3 7 -1")}
          </>
        ) : stroke("M-6 -1 C-3 3.5 3 3.5 6 -1");
  }
  return <g transform={`translate(100 ${art.mouthY}) scale(${s})`}>{body}</g>;
}
