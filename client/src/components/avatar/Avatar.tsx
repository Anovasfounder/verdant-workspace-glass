import { memo, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { backdrops, eyeColors, hairColors, paints, palettes, skins, tone, type AvatarConfig, type AvatarMood, type BrowId, type EyeShapeId, type JawId, type LipId, type NoseId } from "@/data/avatars";
import { useEngineMood, useGaze, useKeyHop, avatarEngine } from "./engine";
import {
  Clay, ClayDefs, Eyewear, FacialHair, HairBack, HairFront, HairShadow, Headwear, HeadwearBack, HijabDrape, HijabFrame,
  INK, JAWS, OUTFITS, UidCtx, coversHair, ell, hidesEars, hidesHair, sparkle, useUid,
} from "./parts";
import { Creature } from "./creatures";

/*
 * A living profile avatar (spec: .claude/skills/avatars/SKILL.md).
 *
 *   <Avatar config={…} live />          follows the app-wide mood (MyAvatar does this)
 *   <Avatar config={…} mood="sleepy" />  a fixed expression
 *   <Avatar config={…} still />          a thumbnail: no loops, no gaze
 *
 * `depth` tilts the whole character toward the pointer (the big stage), `poke` lets a tap
 * tickle it (three quick pokes = sneeze) and `hover` says hello on pointer-over.
 * `closeup` frames just the face (the studio's face-option thumbnails).
 */

type Props = {
  config: AvatarConfig;
  size?: number | string | undefined;
  mood?: AvatarMood | undefined;
  live?: boolean | undefined;
  still?: boolean | undefined;
  depth?: boolean | undefined;
  poke?: boolean | undefined;
  hover?: boolean | undefined;
  label?: string | undefined;
  className?: string | undefined;
  closeup?: boolean | undefined;
};

/** Grown-up proportions: the head sits a little smaller on the shoulders (scaled about the chin). */
const HEAD_SCALE = "translate(100 136) scale(0.93) translate(-100 -136)";

const safe = (id: string) => "av" + id.replace(/[^a-zA-Z0-9_-]/g, "");
const hash = (s: string) => { let h = 3; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };

export function Avatar({ config, size = 40, mood: forced, live = false, still = false, depth = false, poke = false, hover = false, label, className = "", closeup = false }: Props) {
  const uid = safe(useId());
  const engine = useEngineMood(live && !forced);
  const [local, setLocal] = useState<AvatarMood | null>(null);
  const [hovered, setHovered] = useState(false);
  const base: AvatarMood = forced ?? (live ? engine : "idle");
  const mood: AvatarMood = local ?? (hovered && (base === "idle" || base === "paying") ? "hello" : base);

  const wrap = useRef<HTMLSpanElement>(null);
  useGaze(wrap, !still);
  useKeyHop(wrap, live && !still);

  // Sneeze in two beats: "ah…" then "CHOO!".
  const [phase, setPhase] = useState<"ah" | "choo">("ah");
  useEffect(() => {
    if (mood !== "sneeze") return;
    setPhase("ah");
    const t = setTimeout(() => setPhase("choo"), still ? 0 : 720);
    return () => clearTimeout(t);
  }, [mood, still]);

  const taps = useRef<number[]>([]);
  const localTimer = useRef(0);
  useEffect(() => () => clearTimeout(localTimer.current), []);
  const flash = (m: AvatarMood, ms: number) => {
    clearTimeout(localTimer.current);
    setLocal(m);
    localTimer.current = window.setTimeout(() => setLocal(null), ms);
  };
  const onPoke = () => {
    if (!poke) return;
    avatarEngine.touch();
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < 900), t];
    if (taps.current.length >= 3) { taps.current = []; flash("sneeze", 1900); }
    else if (local !== "sneeze") flash("hello", 1100);
  };

  const px = typeof size === "number" ? size : undefined;
  const small = px !== undefined && px < 56;
  // Small avatars frame the face; bigger ones pull back to a bust so the outfit shows.
  const bust = !small && !closeup;
  const blink = `${-((hash(uid) % 600) / 100).toFixed(2)}s`;
  return (
    <span ref={wrap} onPointerDown={poke ? onPoke : undefined}
      onPointerEnter={hover ? () => setHovered(true) : undefined} onPointerLeave={hover ? () => setHovered(false) : undefined}
      className={`av-wrap relative inline-block shrink-0 ${depth ? "av-depth" : ""} ${poke || hover ? "cursor-pointer" : ""} ${className}`}
      style={{ width: size, height: size, "--blink": blink } as CSSProperties}>
      <AvatarSvg config={config} mood={mood} phase={phase} uid={uid} still={still} small={small} bust={bust} closeup={closeup} label={label} />
    </span>
  );
}

const AvatarSvg = memo(function AvatarSvg({ config: c, mood, phase, uid, still, small, bust, closeup, label }: {
  config: AvatarConfig; mood: AvatarMood; phase: "ah" | "choo"; uid: string; still: boolean; small: boolean; bust: boolean; closeup: boolean; label?: string | undefined;
}) {
  const head = JAWS[c.jaw];
  const skin = skins[c.skin];
  const hair = hairColors[c.hairColor].hex;
  const pal = palettes[c.palette].c;
  const hatColor = paints[c.headwearColor].hex;
  const [bgA, bgB] = backdrops[c.backdrop].c;
  const outfit = OUTFITS[c.outfit](pal, uid, skin.shade);
  const hat = coversHair(c.headwear);
  const noHair = hidesHair(c.headwear);
  const ears = !hidesEars(c.headwear);
  const browColor = c.hair === "bald" || c.hair === "buzz" ? tone(hair === "#EFE4C6" ? "#8A6A3A" : hair, -0.1) : tone(hair, -0.15);

  return (
    <UidCtx.Provider value={uid}>
      <svg viewBox="0 0 200 200" width="100%" height="100%" overflow="visible" data-mood={mood}
        className={`av ${still ? "av-still" : ""} ${c.creature ? "av-flat" : ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <defs>
          <ClayDefs uid={uid} />
          <radialGradient id={`${uid}-bg`} cx=".3" cy=".22" r=".95">
            <stop offset="0" stopColor={bgA} />
            <stop offset="1" stopColor={bgB} />
          </radialGradient>
          <clipPath id={`${uid}-disc`}><circle cx="100" cy="100" r="100" /></clipPath>
          <clipPath id={`${uid}-head`}><path d={head} /></clipPath>
        </defs>

        <g clipPath={c.creature ? undefined : `url(#${uid}-disc)`}>
          {!c.creature && <>
          <circle cx="100" cy="100" r="100" fill={`url(#${uid}-bg)`} />
          <g className="av-deco">
            <circle cx="36" cy="54" r="16" fill="#fff" opacity=".16" />
            <circle cx="166" cy="34" r="9" fill="#fff" opacity=".2" />
            <circle cx="172" cy="128" r="22" fill="#fff" opacity=".1" />
            <circle cx="22" cy="140" r="7" fill="#fff" opacity=".18" />
            <path d={sparkle(150, 70, 5)} fill="#fff" opacity=".35" />
          </g>
          {/* the character's soft shadow on the backdrop */}
          <g className="av-p-body"><ellipse cx="110" cy="104" rx="44" ry="50" fill="#1a0b2e" opacity=".16" filter={`url(#${uid}-soft)`} /></g>
          </>}

          {c.creature ? <Creature id={c.creature} pal={pal} mood={mood} phase={phase} /> : (
          <g transform={bust ? "translate(100 26) scale(0.84) translate(-100 -26)" : closeup ? "translate(100 96) scale(1.42) translate(-100 -96)" : undefined}>
          <g className="av-bob"><g className="av-hop">
            <g className="av-p-head"><g className="av-tilt"><g transform={HEAD_SCALE}>
              <HeadwearBack id={c.headwear} color={hatColor} />
              {!noHair && <HairBack id={c.hair} color={hair} hat={hat} />}
            </g></g></g>

            <g className="av-p-body"><g className="av-breathe">
              {outfit.behind}
              {outfit.under}
              <path d="M88 108 L87.5 150 C93 157 107 157 112.5 150 L112 108Z" fill={skin.shade} />
              <path d="M88 118 C94 132 106 132 112 118 L112 134 C106 141 94 141 88 134Z" fill={tone(skin.shade, -0.25)} opacity=".55" />
              <path d="M95 140 L100 150 L105 140" fill="none" stroke={tone(skin.shade, -0.2)} strokeWidth="1.2" opacity=".35" strokeLinecap="round" />
              {outfit.over}
              {c.extras.includes("chain") && <Chain />}
            </g></g>

            <g className="av-p-head"><g className="av-tilt"><g transform={HEAD_SCALE}>
              {c.headwear === "hijab" && <HijabDrape color={hatColor} />}
              {ears && (
                <g className="av-p-ears">
                  {[59, 141].map((x) => (
                    <g key={x}>
                      <Clay d={ell(x, 92, 8, 11)} fill={skin.base} />
                      <path d={ell(x + (x < 100 ? 1.5 : -1.5), 93, 4, 6.5)} fill={skin.shade} opacity=".75" />
                      {c.extras.includes("hoops") && <circle cx={x} cy={107} r={5} fill="none" stroke="#F6C343" strokeWidth={2.2} />}
                      {c.extras.includes("studs") && <path d={sparkle(x, 104, 3.4)} fill="#FFF3A6" stroke="#E0A800" strokeWidth={0.7} />}
                    </g>
                  ))}
                </g>
              )}
              <Clay d={head} fill={skin.base} />
              {/* warm glow on the lower face, like light through skin */}
              <ellipse cx="100" cy="112" rx="28" ry="15" fill={skin.lip} opacity=".07" />
              {!noHair && <HairShadow id={c.hair} hat={hat} />}
              {c.headwear === "hijab" && <HijabFrame color={hatColor} />}

              <g className="av-p-face">
                <Face c={c} mood={mood} phase={phase} skin={skin} brow={browColor} hair={hair} />
                <Eyewear id={c.eyewear} />
              </g>

              {!noHair && <g className="av-p-hair"><HairFront id={c.hair} color={hair} hat={hat} /></g>}
              <g className="av-p-hair"><Headwear id={c.headwear} color={hatColor} /></g>
            </g></g></g>
          </g></g>
          </g>
          )}
        </g>

        {/* glassy rim, like a lens (people only: creatures stand on the page itself) */}
        {!c.creature && <>
        <circle cx="100" cy="100" r="98.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
        <path d="M30 52 A86 86 0 0 1 82 16" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" />
        </>}

        <g className="av-fx" transform={small ? "translate(200 0) scale(1.55) translate(-200 0)" : undefined}>
          <Fx mood={mood} phase={phase} uid={uid} small={small} />
        </g>
      </svg>
    </UidCtx.Provider>
  );
});

/** A gold chain that drapes over whatever the character wears, with a small pendant. */
function Chain() {
  const d = "M82 152 C84 172 92 180 100 180 C108 180 116 172 118 152";
  return (
    <g>
      <path d={d} fill="none" stroke="#9A6C08" strokeWidth={3.4} strokeLinecap="round" opacity={0.55} transform="translate(0 1.2)" />
      <path d={d} fill="none" stroke="#E0A91E" strokeWidth={2.8} strokeLinecap="round" />
      <path d={d} fill="none" stroke="#FFE27A" strokeWidth={1.6} strokeDasharray="2 1.6" strokeLinecap="round" />
      <path d="M100 180 L105 187 L100 194 L95 187Z" fill="#F4C430" stroke="#9A6C08" strokeWidth={1} strokeLinejoin="round" />
      <path d="M98.4 184.5 L100 182.6" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

/* ================= Face ================= */

type Skin = (typeof skins)[keyof typeof skins];

/** Mirror a path's x around 0 (for the right eye and brow, drawn in local coordinates). */
const flipX = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${-Number(x)} ${y}`);

/*
 * Handsome, not cute, and every character their own face. Eyes, brows, nose, lips and jaw each
 * come in a few shapes (AvatarConfig), so two characters never share one template.
 * Eye and brow shapes are drawn for the LEFT side (outer corner at −x) and mirrored for the right.
 */
type EyeArt = { top: string; bot: string; crease: string; lower: string; lid: number; wing?: string; hollow?: boolean };
const EYES: Record<EyeShapeId, EyeArt> = {
  // a lifted outer corner and a relaxed upper lid
  almond: { top: "M-9 -0.8 C-6.8 -5.6 -2 -7.4 2.6 -6.8 C6 -6.2 8.4 -3.4 8.8 0.4", bot: " C6.2 3.6 2.4 4.8 -1.2 4.6 C-4.8 4.4 -7.4 2.4 -9 -0.8Z",
    crease: "M-8 -5.4 C-4 -10 3 -10.6 8.6 -5.6", lower: "M-6.4 3.8 C-2 5.4 3 5.2 6.6 3", lid: 0.22 },
  // a flatter top under a heavy lid fold: calm, a little sleepy-cool
  hooded: { top: "M-9.4 0.2 C-7 -4.2 -2 -5.6 2.6 -5.2 C6.2 -4.8 8.6 -2.6 9 0.6", bot: " C6.4 3.6 2.4 4.6 -1.2 4.4 C-5 4.2 -7.6 2.6 -9.4 0.2Z",
    crease: "M-10 -2.8 C-5 -8 3 -8.4 9.4 -3.2", lower: "M-6.6 3.6 C-2 5 3 4.8 6.8 3", lid: 0.36 },
  // narrow and upturned, with a flick at the outer corner
  fox: { top: "M-10.2 -3.4 C-7.6 -6.4 -2 -7 2.8 -6 C6.2 -5.2 8.4 -2.6 8.6 0.8", bot: " C5.6 3.4 1.6 4 -2 3.4 C-5.8 2.6 -8.4 0 -10.2 -3.4Z",
    crease: "M-9.6 -7 C-4 -10.8 3 -10.6 8.4 -6", lower: "M-7 1.8 C-3 3.8 2.6 4.2 6.4 3", lid: 0.28, wing: "M-10.2 -3.4 l-2.4 -1.8" },
  // set deep under the brow bone, a strong shadow above
  deep: { top: "M-8.6 -0.4 C-6.6 -5.8 -2 -7.6 2.4 -7.2 C5.8 -6.8 8.2 -4 8.6 0", bot: " C6.2 4 2.4 5.2 -1 5 C-4.6 4.8 -7.2 2.8 -8.6 -0.4Z",
    crease: "M-9.4 -7.4 C-4 -11.6 3 -12 9.2 -7.6", lower: "M-6.2 4.2 C-2 5.8 3 5.6 6.4 3.4", lid: 0.2, hollow: true },
  // open and gentle, the outer corner dipping slightly
  soft: { top: "M-9.4 0.8 C-7.2 -4.8 -2.2 -7 2.6 -6.6 C6.2 -6.2 8.6 -3.6 9 0", bot: " C6.6 3.6 2.6 5 -1.4 4.8 C-5.4 4.6 -8 3 -9.4 0.8Z",
    crease: "M-8.6 -4.8 C-4 -9.8 3 -10.4 8.8 -5.4", lower: "M-6.8 4 C-2.4 5.6 3 5.4 6.8 3.2", lid: 0.2 },
};

/** Brow shapes (left side, centred on the brow point; inner end at +x). */
const BROW_ART: Record<BrowId, string> = {
  straight: "M-10.5 3 C-7 -1.6 0 -3.6 9 -1.8 L9.4 1.8 C2 0.6 -4.6 1.8 -10 4.6Z",
  thick: "M-11 3.6 C-7.4 -2.8 0 -5 9.8 -3.2 L10.2 2.6 C2 0.4 -4.6 2 -10.4 5.8Z",
  arched: "M-11 5.2 C-8.4 -0.6 -4.4 -3.6 -0.4 -3.6 C3.6 -3.4 7 -2 9.4 -0.6 L9.2 2.2 C6 1.2 3 0.2 -0.2 0.2 C-4 0.4 -7.6 2.6 -10.4 6.2Z",
  angled: "M-11 6.2 C-8.6 2.4 -6.6 -0.6 -4.6 -2.2 C-1 -3.8 4 -3.4 9.6 -1.8 L9.8 2 C4 0.6 0 0.4 -3.2 1.2 C-6 2.6 -8.2 4.8 -10.2 7.2Z",
  fine: "M-10.6 3.4 C-7 -0.8 0 -2.8 9 -1.6 L9 0.8 C2 -0.2 -4.6 1.4 -10 4.4Z",
};

/** [left, right] brow: lift (−up) and rotation (deg, + lowers the inner end). */
const BROWS: Record<AvatarMood | "ah" | "choo", [number, number, number, number]> = {
  idle: [0, 0, -1, 3], hello: [-3, -3, -3, 3], typing: [-4, -5, -4, 5], thinking: [-5, -10, 1, 7],
  paying: [-1, 9, -1, -9], celebrate: [-4, -3, -4, 3], sleepy: [2, -7, 2, 7], wake: [-6, -4, -6, 4],
  sneeze: [-5, -10, -5, 10], ah: [-5, -10, -5, 10], choo: [3, 13, 3, -13],
};

/** Cheekbone and jaw contour, and where the light catches the chin, per head shape. */
const CONTOUR: Record<JawId, { l: string; chin: [number, number]; cleft?: boolean }> = {
  sculpted: { l: "M61 96 C63 108 68 118 76 124 L84 120 C76 114 71 106 69 96Z", chin: [100, 131] },
  square: { l: "M61 98 C62 110 64 118 70 124 L78 122 C72 116 69 108 68 98Z", chin: [100, 131], cleft: true },
  oval: { l: "M62 100 C64 114 72 124 82 130 L86 124 C78 118 72 110 70 100Z", chin: [100, 130] },
  heart: { l: "M60 92 C62 104 68 116 78 126 L84 121 C76 112 70 102 68 92Z", chin: [100, 132] },
  long: { l: "M61 100 C63 116 70 128 80 134 L85 128 C77 122 71 112 69 100Z", chin: [100, 134] },
};

function Face({ c, mood, phase, skin, brow, hair }: { c: AvatarConfig; mood: AvatarMood; phase: "ah" | "choo"; skin: Skin; brow: string; hair: string }) {
  const uid = useUid();
  const ct = CONTOUR[c.jaw];
  const browArt = BROW_ART[c.brows];
  const key = mood === "sneeze" ? phase : mood;
  const [ly, lr, ry, rr] = BROWS[key];
  const blush = mood === "celebrate" || mood === "paying" ? 0.38 : mood === "hello" || mood === "typing" || mood === "wake" ? 0.26 : mood === "sleepy" ? 0.24 : 0.05;
  const iris = eyeColors[c.eyes].iris;
  const lashes = c.extras.includes("lashes");
  return (
    <>
      {/* cheekbone and jaw contour, chin light */}
      <g clipPath={`url(#${uid}-head)`}>
        <g filter={`url(#${uid}-soft)`} opacity={c.jaw === "sculpted" || c.jaw === "square" ? 0.72 : 0.55}>
          <path d={ct.l} fill={skin.shade} />
          <path d={ct.l} fill={skin.shade} transform="translate(200 0) scale(-1 1)" />
        </g>
        {EYES[c.eyeShape].hollow && (
          <g filter={`url(#${uid}-soft)`} opacity=".4">
            <ellipse cx="83" cy="86" rx="10" ry="4.6" fill={skin.shade} />
            <ellipse cx="117" cy="86" rx="10" ry="4.6" fill={skin.shade} />
          </g>
        )}
      </g>
      <ellipse cx={ct.chin[0]} cy={ct.chin[1]} rx="7" ry="3" fill="#fff" opacity=".16" />
      {ct.cleft && <path d={`M100 ${ct.chin[1] + 1} l0 3`} stroke={skin.shade} strokeWidth="1.3" strokeLinecap="round" opacity=".6" />}
      <ellipse cx="74" cy="106" rx="7" ry="3.6" fill="#FF6F91" opacity={blush} className="av-blush" />
      <ellipse cx="126" cy="106" rx="7" ry="3.6" fill="#FF6F91" opacity={blush} className="av-blush" />
      {c.extras.includes("freckles") && [[72, 102], [78, 100], [76, 106], [128, 102], [122, 100], [124, 106], [69, 105], [131, 105]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.95} fill={tone(skin.shade, -0.25)} opacity=".7" />)}
      {c.extras.includes("bindi") && <circle cx="100" cy="81" r="2.2" fill="#E11D48" />}
      <FacialHair id={c.facial} color={hair} head={JAWS[c.jaw]} />

      <Eye x={83} art={EYES[c.eyeShape]} mood={mood} phase={phase} iris={iris} skin={skin} side={-1} lashes={lashes} />
      <Eye x={117} art={EYES[c.eyeShape]} mood={mood} phase={phase} iris={iris} skin={skin} side={1} lashes={lashes} />

      <g transform={`translate(83 80) translate(0 ${ly}) rotate(${lr})`} className="av-brow"><path d={browArt} fill={brow} /></g>
      <g transform={`translate(117 80) translate(0 ${ry}) rotate(${rr})`} className="av-brow"><path d={flipX(browArt)} fill={brow} /></g>

      <g className={mood === "sneeze" && phase === "ah" ? "av-nose-twitch" : undefined}><Nose id={c.nose} skin={skin} /></g>
      <Mouth mood={mood} phase={phase} skin={skin} tint={lashes} lips={c.lips} />
      {mood === "sleepy" && <circle cx="107" cy="110" r="4.6" className="av-bubble" fill="#E8F6FF" fillOpacity=".55" stroke="#9CD3FF" strokeWidth="1" />}
    </>
  );
}

function Eye({ x, art, mood, phase, iris, skin, side, lashes }: { x: number; art: EyeArt; mood: AvatarMood; phase: "ah" | "choo"; iris: string; skin: Skin; side: -1 | 1; lashes: boolean }) {
  const uid = useUid();
  const f = (d: string) => (side < 0 ? d : flipX(d));
  const ALMOND = art.top + art.bot;
  const line = (d: string, w = 2.6) => <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const flick = lashes && <path d={f("M-8.6 -1.6 l-3.2 -2.6 M-7.4 -3.6 l-2.4 -2.8")} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />;
  if (mood === "sleepy") return <g transform={`translate(${x} 93)`}>{line("M-8.6 -0.6 C-4 3.4 4 3.4 8.6 -0.2")}{flick}</g>;
  if (mood === "celebrate") return <g transform={`translate(${x} 93)`}>{line("M-8 2 C-4 -4.4 4 -4.4 8 2", 2.8)}{flick}</g>;
  if (mood === "sneeze" && phase === "choo") return <g transform={`translate(${x} 92)`}>{line(side < 0 ? "M-6 -4 L5 0 L-6 4" : "M6 -4 L-5 0 L6 4", 2.8)}</g>;
  const money = mood === "paying";
  const wide = mood === "wake";
  const half = mood === "sneeze" && phase === "ah";
  const r = wide ? 4 : mood === "typing" ? 5 : 4.6;
  return (
    <g transform={`translate(${x} 92) ${wide ? "scale(1.1)" : ""}`}>
      <path d={f(art.crease)} fill="none" stroke={tone(skin.shade, -0.1)} strokeWidth="1.4" strokeLinecap="round" opacity=".65" />
      <path d={f(ALMOND)} fill="#FBFAFF" />
      <clipPath id={`${uid}-eye${side}`}><path d={f(ALMOND)} /></clipPath>
      <g clipPath={`url(#${uid}-eye${side})`}>
        <path d={f(ALMOND)} fill="#1a0b2e" opacity=".08" transform="translate(0 -2.4)" />
        <g className="av-look">
          {money ? (
            <g className="av-coin-eye">
              <circle cx="0" cy="-0.4" r="5.4" fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth="1" />
              <text x="0" y="2.4" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ) : (
            <>
              <circle cx="0" cy="-0.6" r={r} fill={iris} />
              <circle cx="0" cy="-0.6" r={r} fill={`url(#${uid}-iris)`} />
              <circle cx="0" cy="-0.6" r={r} fill="none" stroke={INK} strokeOpacity=".55" strokeWidth=".9" />
              <circle cx="0" cy="-0.6" r={r * 0.36} fill={INK} />
              <circle cx={-r * 0.4} cy={-r * 0.5} r={r * 0.22} fill="#fff" />
              <circle cx={r * 0.38} cy={r * 0.3} r={r * 0.12} fill="#fff" opacity=".85" />
              {mood === "typing" && <path d={sparkle(r * 0.35, -r * 0.2, 2.4)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        {/* relaxed upper lid: rests a little low (a calm, confident look), blinks, half-closes before a sneeze */}
        <rect x="-11" y="-8" width="22" height="13.5" fill={skin.base} className={half ? "av-lid-half" : "av-lid"} style={{ "--lid": art.lid } as CSSProperties} />
      </g>
      {line(f(art.top), lashes ? 2.6 : 2.1)}
      {art.wing && lashes && line(f(art.wing), 2.2)}
      <path d={f(art.lower)} fill="none" stroke={tone(skin.shade, -0.15)} strokeWidth="1" strokeLinecap="round" opacity=".5" />
      {flick}
    </g>
  );
}

/** Noses: bridge, the base of the nose, nostrils and a highlight on the tip. */
function Nose({ id, skin }: { id: NoseId; skin: Skin }) {
  const bridge = (d: string, o = 0.55) => <path d={d} fill="none" stroke={skin.shade} strokeWidth="1.8" strokeLinecap="round" opacity={o} />;
  const base = (d: string) => <path d={d} fill="none" stroke={tone(skin.shade, -0.12)} strokeWidth="1.8" strokeLinecap="round" />;
  const nostrils = (dx: number, y: number, rx = 1.4) => [-dx, dx].map((d) => <ellipse key={d} cx={100 + d} cy={y} rx={rx} ry={rx * 0.64} fill={tone(skin.shade, -0.3)} opacity=".6" />);
  const tip = (cx: number, cy: number, rx = 2.2) => <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.68} fill="#fff" opacity=".42" />;
  switch (id) {
    case "strong": return (
      <>
        <path d="M101.6 88 C102.6 95 104 100 105.8 104 C103.8 102.8 102.6 100.6 101.8 97.4Z" fill={skin.shade} opacity=".32" />
        {bridge("M97.4 86 C97 94 95.8 100 94.4 104.8")}
        {base("M93.6 105.8 C96 109.8 104 109.8 106.4 105.8")}
        {nostrils(3.6, 107)}
        <path d="M100.3 90 L100.7 101" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".3" />
        {tip(100.6, 103.4)}
      </>
    );
    case "aquiline": return (
      <>
        {bridge("M97.8 86.5 C96.2 92 97.2 96.4 95.4 101.2 C95 102.6 94.8 103.8 94.6 104.8", 0.6)}
        {base("M94.4 105.8 C96.6 110 103.4 110 105.6 105.8")}
        {nostrils(3.4, 107.2)}
        {tip(100.4, 103.6)}
      </>
    );
    case "broad": return (
      <>
        {bridge("M97.8 91 C97.6 96 96.6 100 95.8 103.2", 0.5)}
        <path d="M92.6 106.6 C92.4 103.8 94.6 102.8 96.4 104.4 M107.4 106.6 C107.6 103.8 105.4 102.8 103.6 104.4" fill="none" stroke={tone(skin.shade, -0.08)} strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
        {base("M93.4 106.8 C96 109.8 104 109.8 106.6 106.8")}
        {nostrils(4.2, 107.4, 1.6)}
        {tip(100.4, 103.8, 2.8)}
      </>
    );
    case "fine": return (
      <>
        {bridge("M98.4 92 C98.2 97 97.2 101 96.6 104.2", 0.5)}
        {base("M96.2 105.2 C97.8 107.6 102.2 107.6 103.8 105.2")}
        {nostrils(2.6, 106, 1.1)}
        {tip(100.4, 103, 1.8)}
      </>
    );
    default: return (
      <>
        {bridge("M97.6 90 C97.2 96 95.6 101 94.8 104.6")}
        {base("M94.6 105.4 C96.6 108.6 103.4 108.6 105.4 105.4")}
        {nostrils(3.4, 106.4)}
        {tip(100.6, 102.6)}
      </>
    );
  }
}

function Mouth({ mood, phase, skin, tint, lips }: { mood: AvatarMood; phase: "ah" | "choo"; skin: Skin; tint: boolean; lips: LipId }) {
  const uid = useUid();
  const inside = "#4A1A26", tongue = "#F2707F";
  const lip = tint ? "#D2456A" : skin.lip;
  const edge = tone(lip, -0.15);
  /** An open smile: dark inside, a row of top teeth, maybe a tongue. */
  const open = (d: string, tong = false) => (
    <g>
      <path d={d} fill={inside} stroke={edge} strokeWidth="1.3" strokeLinejoin="round" />
      <clipPath id={`${uid}-mouth`}><path d={d} /></clipPath>
      <g clipPath={`url(#${uid}-mouth)`}>
        <rect x="-14" y="-6" width="28" height="5.6" rx="2" fill="#fff" />
        {tong && <ellipse cx="0" cy="10" rx="6.5" ry="4.4" fill={tongue} />}
      </g>
    </g>
  );
  const lower = <path d="M-4.6 3.2 C-2 5 2 5 4.8 3" fill="none" stroke={lip} strokeWidth="2.2" strokeLinecap="round" opacity={tint ? 0.75 : 0.35} />;
  let body;
  switch (mood === "sneeze" ? phase : mood) {
    case "hello": body = open("M-9.5 -1.4 C-4 0.6 4 0.6 9.5 -1.6 C7 6.2 -7 6.4 -9.5 -1.4Z"); break;
    case "typing": body = open("M-10.5 -2 C-4 0.2 4 0.2 10.5 -2 C8 8 -8 8 -10.5 -2Z", true); break;
    case "celebrate": body = open("M-11.5 -2.4 C-4 0 4 0 11.5 -2.4 C9 11 -9 11 -11.5 -2.4Z", true); break;
    case "paying": body = (
      <g>
        <path d="M-11 -1.6 C-4 0.4 4 0.4 11 -2.4 C8 6.4 -8 6.6 -11 -1.6Z" fill="#fff" stroke={edge} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M-9 1.6 C-3 3 3 3 9 1 M-3.6 -0.4 L-3.8 4.6 M3.6 -0.4 L3.8 4.6" fill="none" stroke={edge} strokeWidth=".8" opacity=".55" />
      </g>
    ); break;
    case "thinking": body = <><path d="M-4 1 C0 1.6 4 0.4 8.4 -2.4" fill="none" stroke={edge} strokeWidth="2.4" strokeLinecap="round" />{lower}</>; break;
    case "sleepy": body = <ellipse cx="0" cy="1" rx="2.8" ry="2.2" fill={inside} />; break;
    case "wake": body = <ellipse cx="0" cy="1" rx="4" ry="5" fill={inside} stroke={edge} strokeWidth="1" />; break;
    case "ah": body = <g><ellipse cx="0" cy="2" rx="4.8" ry="6.4" fill={inside} /><ellipse cx="0" cy="5.8" rx="3.2" ry="2.2" fill={tongue} /></g>; break;
    case "choo": body = <path d="M-6.5 1 C-2 -2 2 -2 6.5 1" fill="none" stroke={edge} strokeWidth="2.6" strokeLinecap="round" />; break;
    // idle: the resting mouth is part of the face (half-smile, full lips, smirk or firm)
    default: body = <RestMouth lips={lips} lip={lip} edge={edge} tint={tint} lower={lower} />;
  }
  return <g transform="translate(100 119)">{body}</g>;
}

/** The mouth at rest. Each style keeps a calm, grown-up look: no open grin. */
function RestMouth({ lips, lip, edge, tint, lower }: { lips: LipId; lip: string; edge: string; tint: boolean; lower: ReactNode }) {
  const line = (d: string, w = 2.3) => <path d={d} fill="none" stroke={edge} strokeWidth={w} strokeLinecap="round" />;
  switch (lips) {
    case "full": return (
      <>
        <path d="M-8.6 -0.4 C-5.6 -2.8 -2.4 -3.8 0 -2.4 C2.4 -3.8 5.6 -2.8 8.8 -0.6 C4 0.8 -4 0.8 -8.6 -0.4Z" fill={lip} opacity={tint ? 0.9 : 0.7} />
        <path d="M-7.6 0.2 C-4 1.4 4 1.4 7.8 0 C5.6 5.4 -5.4 5.4 -7.6 0.2Z" fill={lip} opacity={tint ? 0.85 : 0.62} />
        <path d="M-2.6 2.6 C-0.6 3.2 1.4 3.2 3 2.4" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity=".45" />
        {line("M-8.8 -0.4 C-3.6 1.2 3.6 1.2 9 -0.8", 1.6)}
      </>
    );
    case "smirk": return (
      <>
        {line("M-7.4 0.8 C-3 1.8 2.6 1.2 8.4 -3.6")}
        <path d="M9.2 -4 c0.9 -0.4 1.3 -1.3 1.1 -2.2" fill="none" stroke={edge} strokeWidth="1.4" strokeLinecap="round" opacity=".6" />
        <g transform="translate(1 -0.6)">{lower}</g>
      </>
    );
    case "firm": return (
      <>
        {line("M-8 0 C-3 1.2 3 1.2 8 -0.4", 2.1)}
        <path d="M-3.8 3.4 C-1.6 4.6 1.6 4.6 3.8 3.2" fill="none" stroke={lip} strokeWidth="2" strokeLinecap="round" opacity={tint ? 0.7 : 0.3} />
      </>
    );
    default: return <>{line("M-8.4 -0.4 C-3.6 2.4 2.6 2.4 8.8 -2.2")}<path d="M8.8 -2.2 l1.2 -0.9" stroke={edge} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />{lower}</>;
  }
}

/* ================= FX ================= */

function Fx({ mood, phase, uid, small }: { mood: AvatarMood; phase: "ah" | "choo"; uid: string; small: boolean }) {
  const txt = { fontFamily: "ui-rounded, system-ui, sans-serif", fontWeight: 900, paintOrder: "stroke" as const, stroke: "#fff", strokeLinejoin: "round" as const };
  switch (mood) {
    case "sleepy":
      return (
        <g>
          {[[150, 62, 26], [166, 42, 33], [182, 18, 40]].map(([x, y, s], i) => (
            <text key={i} x={x} y={y} fontSize={s} fill="#6D5BFF" strokeWidth={5} className="av-z" style={{ ...txt, animationDelay: `${i * 0.7}s` }}>{i === 2 ? "Z" : "z"}</text>
          ))}
        </g>
      );
    case "thinking":
      return (
        <g>
          {[[150, 54, 4.5], [163, 38, 6.5], [180, 18, 10]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" stroke="#B9A6FF" strokeWidth={1.5} className="av-dot" style={{ animationDelay: `${i * 0.25}s` }} />
          ))}
        </g>
      );
    case "typing":
      return (
        <g>
          {(small ? [[176, 24, 11, "#FFD23F"], [192, 50, 7, "#FF6FB1"]] : [[34, 40, 9, "#FFD23F"], [168, 46, 11, "#FF6FB1"], [176, 96, 7, "#21C7B7"]]).map(([x, y, r, f], i) => (
            <path key={i} d={sparkle(x as number, y as number, r as number)} fill={f as string} stroke="#fff" strokeWidth={1.6} className="av-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      );
    case "paying":
      return (
        <g>
          {(small ? [[180, 34, 15, 0]] : [[164, 150, 13, 0], [36, 160, 10, 0.9], [176, 96, 8, 1.6]]).map(([x, y, r, d], i) => (
            <g key={i} className="av-coin" style={{ animationDelay: `${d}s` }}>
              <circle cx={x} cy={y} r={r} fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth={1.4} />
              <text x={x} y={(y as number) + (r as number) * 0.42} textAnchor="middle" fontSize={(r as number) * 1.25} fontWeight={900} fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ))}
        </g>
      );
    case "celebrate":
      return (
        <g>
          {(small ? [["#FF6FB1", 150, 14, -20], ["#FFD23F", 176, 30, 15], ["#21C7B7", 190, 8, -30], ["#7B4DFF", 186, 52, 25]] : [["#FF6FB1", 30, 40, -20], ["#FFD23F", 60, 18, 15], ["#21C7B7", 140, 16, -30], ["#7B4DFF", 172, 40, 25], ["#FF8A1F", 18, 90, 40], ["#2FD58E", 184, 88, -15], ["#3DA5FF", 100, 8, 10]]).map(([f, x, y, r], i) => (
            <rect key={i} x={x as number} y={y as number} width={9} height={5} rx={1.5} fill={f as string} transform={`rotate(${r} ${x} ${y})`} className="av-confetti" style={{ animationDelay: `${i * 0.08}s` }} />
          ))}
        </g>
      );
    case "wake":
      return <text x={160} y={52} fontSize={46} fill="#FF4D8D" strokeWidth={6} className="av-pop" style={txt}>!</text>;
    case "sneeze":
      return phase === "choo" ? (
        <g className="av-pop">
          <text x={146} y={44} fontSize={24} fill="#FF6B5B" strokeWidth={5} transform="rotate(-12 146 44)" textAnchor="middle" style={txt}>ACHOO!</text>
          {[[130, 122, 2.6], [140, 114, 2], [138, 130, 1.8], [148, 124, 1.4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#BFE3FF" stroke="#7CC0F5" strokeWidth={0.6} />)}
        </g>
      ) : <text x={150} y={48} fontSize={22} fill="#7B4DFF" strokeWidth={5} className="av-ahh" style={txt}>ah…</text>;
    default:
      return null;
  }
}
