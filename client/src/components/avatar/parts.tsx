import { createContext, useContext, type ReactNode } from "react";
import { tone, type EyewearId, type FacialId, type HairId, type HeadwearId, type JawId, type OutfitId } from "@/data/avatars";

/*
 * Avatar drawings on a 200×200 canvas. Anatomy, layer order and the shading recipe are in
 * .claude/skills/avatars/SKILL.md. Head: ellipse (100, 88) rx 41 ry 45. Eyes at (83, 92)
 * and (117, 92). Torso path TORSO. Solid parts use Clay (base + violet rim shadow + top-left
 * highlight), so everything reads like a soft 3D render.
 */

/** Per-avatar id prefix for gradients, patterns and clip paths. */
export const UidCtx = createContext("av");
export const useUid = () => useContext(UidCtx);

export const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
export const circ = (cx: number, cy: number, r: number) => ell(cx, cy, r, r);
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${200 - Number(x)} ${y}`);

/**
 * Head shapes. They all share the dome and the cheek line down to the ears (top y 42, sides
 * x 59 / 141 at eye height), so hair, hats and ears fit every one; they differ from the
 * cheekbones down: the jaw angle, how wide the jaw stays and where the chin lands (y 136–140).
 */
const DOME = "M100 42 C124 42 141 58 141 84";
const DOME_BACK = "C59 58 76 42 100 42Z";
export const JAWS: Record<JawId, string> = {
  // a defined jaw angle under high cheekbones, a firm chin
  sculpted: `${DOME} C141 100 138 110 132 118 C126 126 116 132 108 135 C104 136.6 96 136.6 92 135 C84 132 74 126 68 118 C62 110 59 100 59 84 ${DOME_BACK}`,
  // wide, square jaw and a flat chin
  square: `${DOME} C141 100 140 112 136 120 C132 128 120 134 110 136 C104 137 96 137 90 136 C80 134 68 128 64 120 C60 112 59 100 59 84 ${DOME_BACK}`,
  oval: `${DOME} C141 102 135 116 124 126 C116 133 108 136 100 136 C92 136 84 133 76 126 C65 116 59 102 59 84 ${DOME_BACK}`,
  // full cheekbones narrowing to a fine, pointed chin
  heart: `${DOME} C141 98 136 110 126 121 C117 130 107 136.4 100 137.4 C93 136.4 83 130 74 121 C64 110 59 98 59 84 ${DOME_BACK}`,
  // a longer face with a lower chin
  long: `${DOME} C141 104 136 120 125 130 C117 137 108 140 100 140 C92 140 83 137 75 130 C64 120 59 104 59 84 ${DOME_BACK}`,
};
/** The default head (oval). */
export const HEAD = JAWS.oval;
export const TORSO = "M8 250 L14 214 C16 176 48 151 100 151 C152 151 184 176 186 214 L192 250Z";
export const INK = "#20122E";
const METAL = "#D9DEE6";
const METAL_D = "#8E97A8";
const GOLD = "#F6C343";
const GOLD_D = "#B7860B";

/** A solid, softly lit part: base, then `children` (patterns), then rim shadow and highlight. */
export function Clay({ d, fill, hl = 1, sh = 1, children }: { d: string; fill: string; hl?: number; sh?: number; children?: ReactNode }) {
  const uid = useUid();
  return (
    <>
      <path d={d} fill={fill} />
      {children}
      {sh > 0 && <path d={d} fill={`url(#${uid}-sh)`} opacity={sh} />}
      {hl > 0 && <path d={d} fill={`url(#${uid}-hl)`} opacity={hl} />}
    </>
  );
}

/** The shared gradients and filters every avatar defines once. */
export function ClayDefs({ uid }: { uid: string }) {
  return (
    <>
      <radialGradient id={`${uid}-hl`} cx=".32" cy=".24" r=".62">
        <stop offset="0" stopColor="#fff" stopOpacity=".62" />
        <stop offset=".38" stopColor="#fff" stopOpacity=".16" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${uid}-sh`} cx=".44" cy=".38" r=".74">
        <stop offset=".55" stopColor="#1a0b2e" stopOpacity="0" />
        <stop offset="1" stopColor="#1a0b2e" stopOpacity=".34" />
      </radialGradient>
      <radialGradient id={`${uid}-coin`} cx=".35" cy=".3" r=".75">
        <stop offset="0" stopColor="#FFF4B8" />
        <stop offset=".55" stopColor="#FFCB2E" />
        <stop offset="1" stopColor="#D99A00" />
      </radialGradient>
      <linearGradient id={`${uid}-lens`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3B2470" />
        <stop offset="1" stopColor="#120A26" />
      </linearGradient>
      <radialGradient id={`${uid}-iris`} cx=".5" cy=".75" r=".7">
        <stop offset="0" stopColor="#fff" stopOpacity=".45" />
        <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".35" />
      </radialGradient>
      <linearGradient id={`${uid}-avi`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2A1B55" stopOpacity=".92" />
        <stop offset=".6" stopColor="#7B3F8F" stopOpacity=".78" />
        <stop offset="1" stopColor="#FF9E6B" stopOpacity=".7" />
      </linearGradient>
      <filter id={`${uid}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2" /></filter>
    </>
  );
}

/** Thin fabric line: seams, folds, stitches. */
const Line = ({ d, c, w = 1.6, o = 1, dash, cap = "round" }: { d: string; c: string; w?: number; o?: number; dash?: string; cap?: "round" | "butt" }) => (
  <path d={d} fill="none" stroke={c} strokeWidth={w} strokeOpacity={o} strokeLinecap={cap} strokeLinejoin="round" strokeDasharray={dash} />
);
const Dot = ({ x, y, r, c, o }: { x: number; y: number; r: number; c: string; o?: number }) => <circle cx={x} cy={y} r={r} fill={c} opacity={o} />;
/** A metal or plastic button with a little shine. */
const Btn = ({ x, y, r = 2.6, c = METAL, ring = METAL_D }: { x: number; y: number; r?: number; c?: string; ring?: string }) => (
  <g><circle cx={x} cy={y} r={r} fill={c} stroke={ring} strokeWidth={0.9} /><circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.32} fill="#fff" opacity={0.75} /></g>
);
const star = (cx: number, cy: number, R: number, r: number, n = 5) => {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2, rad = i % 2 ? r : R;
    d += `${i ? "L" : "M"}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }
  return d + "Z";
};
export const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}C${cx + r * 0.18} ${cy - r * 0.18} ${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy}C${cx + r * 0.18} ${cy + r * 0.18} ${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r}C${cx - r * 0.18} ${cy + r * 0.18} ${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy}C${cx - r * 0.18} ${cy - r * 0.18} ${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r}Z`;

/** Folds at the armpits and waist, shared by every outfit. */
function Folds({ c }: { c: string }) {
  return (
    <>
      <Line d="M46 184 C52 192 55 202 55 250" c={c} w={2.4} o={0.16} />
      <Line d="M154 184 C148 192 145 202 145 250" c={c} w={2.4} o={0.16} />
      <Line d="M62 200 C70 204 74 210 76 250" c={c} w={1.8} o={0.12} />
      <Line d="M138 200 C130 204 126 210 124 250" c={c} w={1.8} o={0.12} />
    </>
  );
}

/* ================= Hair ================= */

type HairArt = { back?: (c: string) => ReactNode; front?: string; extra?: (c: string) => ReactNode; strands?: string[] };

const curls = (list: [number, number, number][], c: string) => list.map(([x, y, r], i) => <Clay key={i} d={circ(x, y, r)} fill={i % 2 ? tone(c, -0.06) : c} sh={0.9} hl={0.9} />);

const afroBack = (() => {
  const pts: [number, number, number][] = [];
  for (let deg = 165; deg <= 375; deg += 21) {
    const a = (deg * Math.PI) / 180;
    pts.push([100 + 58 * Math.cos(a), 80 + 50 * Math.sin(a), 18]);
  }
  pts.push([46, 104, 15], [154, 104, 15]);
  return pts;
})();

export const HAIR: Record<HairId, HairArt> = {
  bald: {},
  fade: {
    // textured top with volume, faded short sides
    extra: (c) => (
      <g fill={c} opacity={0.42}>
        <path d="M59.4 92 C58 70 64 56 76 47 C70 60 66 74 65 92Z" />
        <path d="M140.6 92 C142 70 136 56 124 47 C130 60 134 74 135 92Z" />
      </g>
    ),
    front: "M62 76 C60 58 68 44 80 38 C86 28 106 22 124 28 C138 34 144 50 140 70 C136 62 128 56 118 55 C106 52 94 56 84 56 C74 58 66 66 62 76Z",
    strands: ["M84 56 C88 44 96 36 108 30", "M100 54 C104 44 112 36 124 32", "M118 55 C124 48 130 42 134 36", "M70 62 C72 52 78 44 86 40"],
  },
  slick: {
    front: "M58 86 C54 60 66 40 92 34 C112 30 134 36 142 56 C145 66 144 78 142 86 C138 72 130 62 116 58 C102 54 84 56 70 62 C64 68 60 76 58 86Z",
    strands: ["M70 62 C80 48 96 40 116 38", "M84 57 C96 46 112 42 130 44", "M100 55 C112 48 126 48 138 54", "M64 72 C70 58 82 48 98 42"],
  },
  manbun: {
    back: (c) => <><Clay d={circ(100, 30, 12.5)} fill={c} /><Line d="M92 28 C96 22 104 22 108 28" c={tone(c, -0.35)} w={1.6} o={0.45} /><path d="M90 38 h20 v4 h-20Z" fill="#262338" opacity={0.85} /></>,
    front: "M59 88 C55 58 76 40 100 40 C124 40 145 58 141 88 C138 72 128 62 112 58 C100 56 82 58 70 64 C64 70 61 78 59 88Z",
    strands: ["M70 64 C78 52 88 44 98 40", "M86 58 C92 50 98 44 104 40", "M112 58 C114 50 110 44 104 40", "M128 66 C126 54 116 44 106 40"],
  },
  waves: {
    back: (c) => (
      <>
        <Clay d="M44 172 C30 152 36 122 40 102 C36 70 54 36 100 34 C146 36 164 70 160 102 C164 122 170 152 156 172 C146 180 132 178 124 168 C128 152 126 134 120 122 L80 122 C74 134 72 152 76 168 C68 178 54 180 44 172Z" fill={tone(c, -0.08)} />
        <Line d="M50 112 C44 126 52 138 46 152" c={tone(c, -0.35)} w={2} o={0.45} />
        <Line d="M150 112 C156 126 148 138 154 152" c={tone(c, -0.35)} w={2} o={0.45} />
        <Line d="M48 128 C44 140 50 150 48 162" c="#fff" w={2} o={0.22} />
      </>
    ),
    front: "M57 104 C48 62 72 34 104 35 C134 36 152 58 145 98 C140 76 130 62 116 56 C108 68 94 76 78 80 C68 84 62 92 57 104Z",
    strands: ["M116 56 C106 48 94 44 82 46", "M78 80 C92 72 104 62 112 50", "M64 90 C70 80 80 74 92 70"],
  },
  buzz: { front: "M61 84 C57 58 76 42 100 42 C124 42 143 58 139 84 C134 70 120 63 100 63 C80 63 66 70 61 84Z" },
  crop: {
    front: "M57 90 C51 54 74 33 101 33 C129 33 151 54 143 90 C141 78 136 69 130 64 C123 71 111 68 104 62 C96 70 83 71 73 67 C65 71 60 79 57 90Z",
    strands: ["M104 62 C106 52 112 44 120 40", "M86 66 C90 56 96 48 104 44", "M130 64 C132 56 130 48 126 44"],
  },
  quiff: {
    front: "M58 88 C53 58 67 41 84 36 C88 24 110 19 127 27 C143 35 150 60 142 88 C138 73 130 64 118 61 C104 58 92 63 80 63 C68 65 61 75 58 88Z",
    strands: ["M84 36 C96 30 110 30 122 36", "M80 62 C88 48 100 38 114 32", "M118 61 C124 52 128 44 128 34"],
  },
  sidepart: {
    front: "M57 92 C51 55 74 35 100 35 C127 35 149 55 143 92 C141 76 135 64 126 57 C112 66 88 68 66 70 C61 77 58 84 57 92Z",
    strands: ["M126 57 C118 48 108 42 96 38", "M66 70 C80 62 98 56 116 52"],
  },
  spiky: {
    front: "M58 88 C56 66 61 54 69 47 L63 33 L79 39 L82 24 L95 34 L104 19 L112 34 L125 24 L127 39 L141 34 L135 49 C143 60 145 74 142 88 C138 73 128 65 114 63 C100 61 86 63 74 65 C66 69 60 77 58 88Z",
    strands: ["M96 34 C98 44 100 52 100 60", "M112 34 C112 44 112 52 114 62", "M82 39 C84 48 86 56 88 63"],
  },
  curly: {
    front: "M58 88 C54 58 76 40 100 40 C124 40 146 58 142 88 C136 76 124 68 100 68 C76 68 64 76 58 88Z",
    extra: (c) => curls([[62, 74, 9], [66, 58, 10], [78, 46, 11], [94, 40, 11], [110, 40, 11], [124, 46, 11], [135, 58, 10], [139, 74, 9], [80, 62, 9], [96, 58, 9.5], [112, 60, 9], [126, 66, 8]], c),
  },
  afro: {
    back: (c) => <><Clay d={ell(100, 80, 62, 56)} fill={c} />{curls(afroBack, c)}</>,
    front: "M60 84 C58 62 76 48 100 48 C124 48 142 62 140 84 C134 72 120 66 100 66 C80 66 66 72 60 84Z",
    extra: (c) => curls([[66, 70, 8], [76, 60, 8.5], [90, 55, 8.5], [104, 54, 8.5], [118, 56, 8.5], [130, 62, 8], [137, 72, 7.5]], c),
  },
  bob: {
    back: (c) => <Clay d="M50 122 C42 70 64 34 100 34 C136 34 158 70 150 122 C144 127 137 125 134 119 L66 119 C63 125 56 127 50 122Z" fill={tone(c, -0.08)} />,
    front: "M59 86 C56 53 77 37 100 37 C123 37 144 53 141 86 C137 76 133 71 127 70 L73 70 C67 71 62 77 59 86Z",
    strands: ["M80 70 C80 60 84 50 92 44", "M100 70 C100 58 102 48 108 42", "M120 70 C121 60 124 52 128 48"],
  },
  long: {
    back: (c) => (
      <>
        <Clay d="M48 172 C36 122 40 52 100 35 C160 52 164 122 152 172 C140 179 127 175 121 165 L79 165 C73 175 60 179 48 172Z" fill={tone(c, -0.08)} />
        <Line d="M58 120 C56 140 58 156 62 168" c={tone(c, -0.35)} w={2} o={0.45} />
        <Line d="M142 120 C144 140 142 156 138 168" c={tone(c, -0.35)} w={2} o={0.45} />
      </>
    ),
    front: "M57 98 C51 56 75 35 102 36 C129 37 150 57 143 98 C139 77 129 63 117 58 C105 71 84 75 66 77 C61 83 58 90 57 98Z",
    strands: ["M117 58 C110 50 100 44 88 42", "M66 77 C78 70 94 62 106 54"],
  },
  ponytail: {
    back: (c) => (
      <>
        <Clay d="M128 46 C158 44 174 74 168 106 C165 124 158 138 148 152 C150 128 150 104 140 86 C136 74 132 62 128 46Z" fill={tone(c, -0.06)} />
        <Line d="M146 70 C156 86 158 106 152 132" c={tone(c, -0.35)} w={2} o={0.45} />
      </>
    ),
    front: "M58 90 C53 56 76 38 100 38 C124 38 146 54 142 90 C139 74 131 63 119 59 C103 56 88 60 76 64 C66 68 60 78 58 90Z",
    strands: ["M76 64 C90 54 106 48 124 46"],
    extra: () => <Clay d={circ(132, 50, 6)} fill="#FF4D8D" />,
  },
  buns: {
    back: (c) => <><Clay d={circ(68, 42, 16)} fill={c} /><Clay d={circ(132, 42, 16)} fill={c} /><Line d="M60 36 C64 30 72 28 78 32" c={tone(c, -0.35)} w={2} o={0.4} /><Line d="M122 32 C128 28 136 30 140 36" c={tone(c, -0.35)} w={2} o={0.4} /></>,
    front: "M58 90 C54 57 76 41 100 41 C124 41 146 57 142 90 C139 73 128 61 104 59 L100 50 L96 59 C72 61 61 73 58 90Z",
    strands: ["M96 59 C88 52 80 50 70 54", "M104 59 C112 52 120 50 130 54"],
  },
};

/** Styles that would poke through a hat get a short version under one. */
const tuckUnderHat: HairId[] = ["quiff", "spiky", "curly", "afro", "buns", "fade", "slick", "manbun"];

export function hairFor(id: HairId, hat: boolean): HairArt {
  if (hat && tuckUnderHat.includes(id)) return { front: HAIR.crop.front! };
  return HAIR[id];
}

export function HairBack({ id, color, hat }: { id: HairId; color: string; hat: boolean }) {
  const h = HAIR[id];
  if (!h.back || (hat && (id === "afro" || id === "buns" || id === "manbun"))) return null;
  return <>{h.back(color)}</>;
}

export function HairFront({ id, color, hat }: { id: HairId; color: string; hat: boolean }) {
  const uid = useUid();
  const h = hairFor(id, hat);
  if (!h.front) return null;
  const dark = tone(color, -0.38);
  return (
    <>
      <Clay d={h.front} fill={color} />
      <clipPath id={`${uid}-hair`}><path d={h.front} /></clipPath>
      <g clipPath={`url(#${uid}-hair)`}>
        {h.strands?.map((d, i) => <Line key={i} d={d} c={dark} w={1.8} o={0.45} />)}
        {/* glossy band, like a studio-lit toy */}
        <Line d="M70 58 C80 46 92 42 104 42" c="#fff" w={4} o={0.38} />
        <Line d="M110 42 C116 42 120 43 124 45" c="#fff" w={3} o={0.28} />
      </g>
      {h.extra?.(color)}
    </>
  );
}

/** The soft shadow the fringe casts on the forehead (drawn clipped to the head). */
export function HairShadow({ id, hat }: { id: HairId; hat: boolean }) {
  const uid = useUid();
  const h = hairFor(id, hat);
  if (!h.front && !hat) return null;
  return (
    <g clipPath={`url(#${uid}-head)`} filter={`url(#${uid}-soft)`} opacity={0.22}>
      {h.front && <path d={h.front} fill="#1a0b2e" transform="translate(0 5)" />}
      {hat && <path d="M56 76 C70 70 130 70 146 76 L146 70 L56 70Z" fill="#1a0b2e" transform="translate(0 6)" />}
    </g>
  );
}

/* ================= Headwear ================= */

export function HeadwearBack({ id, color }: { id: HeadwearId; color: string }) {
  if (id !== "hijab") return null;
  return <Clay d="M44 146 C34 84 56 30 100 30 C144 30 166 84 156 146 C150 170 128 178 100 178 C72 178 50 170 44 146Z" fill={tone(color, -0.1)} />;
}

/** Hijab drape over the shoulders: in front of the clothes, behind the chin. */
export function HijabDrape({ color }: { color: string }) {
  return (
    <>
      <Clay d="M58 100 C60 126 78 138 100 138 C122 138 140 126 142 100 C150 130 158 156 174 182 C150 198 50 198 26 182 C42 156 50 130 58 100Z" fill={color} />
      <Line d="M70 146 C82 158 118 158 130 146" c={tone(color, -0.3)} w={2} o={0.35} />
      <Line d="M56 170 C76 182 124 182 144 170" c={tone(color, -0.3)} w={2} o={0.25} />
      <Btn x={128} y={150} r={2.6} c={GOLD} ring={GOLD_D} />
    </>
  );
}

/** Hijab frame around the face (drawn after the head, before the features). */
export function HijabFrame({ color }: { color: string }) {
  return (
    <>
      <path d={`${ell(100, 86, 47, 53)} ${ell(100, 92, 37.5, 41)}`} fillRule="evenodd" fill={color} />
      <Line d={ell(100, 92, 38.5, 42)} c={tone(color, -0.25)} w={1.6} o={0.5} />
      <Line d="M66 50 C80 38 120 38 134 50" c="#fff" w={4} o={0.3} />
    </>
  );
}

export function Headwear({ id, color }: { id: HeadwearId; color: string }) {
  const d = tone(color, -0.3);
  switch (id) {
    case "cap":
      return (
        <>
          <Clay d="M56 78 C55 46 76 30 100 30 C125 30 145 46 145 74 C132 67 116 64 100 64 C84 64 68 68 56 78Z" fill={color} />
          <Line d="M100 31 C95 44 92 55 90 66" c={d} w={1.6} o={0.5} />
          <Line d="M100 31 C108 44 114 54 118 65" c={d} w={1.6} o={0.5} />
          <Line d="M100 31 C84 40 70 54 62 72" c={d} w={1.4} o={0.35} />
          <Dot x={126} y={46} r={1.6} c={d} />
          <Dot x={74} y={48} r={1.6} c={d} />
          <Clay d="M90 66 C112 56 150 56 172 68 C180 73 176 81 166 80 C148 76 122 74 96 76 C90 75 87 70 90 66Z" fill={tone(color, -0.08)} />
          <Line d="M96 74 C122 71 148 73 168 79" c={d} w={1.2} o={0.5} dash="2 2" />
          <Clay d={circ(100, 30, 4.6)} fill={tone(color, 0.1)} />
        </>
      );
    case "beanie":
      return (
        <>
          <Clay d="M57 80 C55 45 76 28 100 28 C124 28 145 45 143 80Z" fill={color} />
          {[70, 82, 94, 106, 118, 130].map((x) => <Line key={x} d={`M${x} ${x < 100 ? 36 + (100 - x) / 4 : 36 + (x - 100) / 4} L${x + (x - 100) * 0.08} 70`} c={d} w={1.6} o={0.22} />)}
          <Clay d="M53 70 C70 63 130 63 147 70 L148 88 C130 81 70 81 52 88Z" fill={tone(color, -0.1)} />
          {Array.from({ length: 19 }, (_, i) => 56 + i * 5).map((x) => <Line key={x} d={`M${x} ${69 - Math.sin(((x - 52) / 96) * Math.PI) * 3} l0 14`} c={d} w={1.4} o={0.28} />)}
          <Clay d={circ(100, 24, 11)} fill={tone(color, 0.55)} />
          {[[93, 18], [104, 16], [109, 25], [94, 29], [100, 23]].map(([x, y], i) => <Dot key={i} x={x!} y={y!} r={2.2} c="#fff" o={0.5} />)}
        </>
      );
    case "bucket":
      return (
        <>
          <Clay d="M66 64 C66 40 80 30 100 30 C120 30 134 40 134 64Z" fill={color} />
          <path d="M66 56 L134 56 L134 64 L66 64Z" fill={tone(color, -0.35)} />
          <Clay d="M42 72 C56 58 144 58 158 72 C152 81 128 78 100 78 C72 78 48 81 42 72Z" fill={tone(color, -0.04)} />
          <Line d="M50 72 C66 64 134 64 150 72" c="#fff" w={1.2} o={0.6} dash="2.2 2.2" />
          <Line d="M70 46 C74 38 84 34 92 34" c="#fff" w={3} o={0.35} />
        </>
      );
    case "beret":
      return (
        <>
          <Clay d="M52 64 C46 44 84 26 120 28 C148 30 160 48 148 61 C132 70 74 72 52 64Z" fill={color} />
          <path d="M112 28 l1 -7 l4 0.5 l-1 7Z" fill={d} />
          <Line d="M56 62 C80 68 128 66 146 60" c={d} w={1.8} o={0.4} />
        </>
      );
    case "headphones":
      return (
        <>
          <path d="M54 94 C48 34 152 34 146 94" fill="none" stroke={d} strokeWidth={9} strokeLinecap="round" />
          <path d="M54 94 C48 34 152 34 146 94" fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" />
          <Line d="M64 52 C78 38 96 35 110 36" c="#fff" w={2} o={0.5} />
          {[46, 138].map((x) => (
            <g key={x}>
              <Clay d={`M${x} 82 a8 8 0 0 1 8 -8 h0 a8 8 0 0 1 8 8 v18 a8 8 0 0 1 -8 8 h0 a8 8 0 0 1 -8 -8Z`} fill={color} />
              <path d={`M${x + (x < 100 ? 12 : 0)} 80 h4 v22 h-4Z`} fill={tone(color, -0.45)} />
              <Dot x={x + 8} y={91} r={2.4} c="#fff" o={0.7} />
            </g>
          ))}
        </>
      );
    default:
      return null;
  }
}

export const hidesEars = (h: HeadwearId) => h === "hijab" || h === "headphones";
export const hidesHair = (h: HeadwearId) => h === "hijab";
export const coversHair = (h: HeadwearId) => h === "cap" || h === "beanie" || h === "bucket" || h === "beret";

/* ================= Face extras ================= */

export function Eyewear({ id }: { id: EyewearId }) {
  const uid = useUid();
  if (id === "none") return null;
  if (id === "shades") {
    return (
      <g>
        {[83, 117].map((x) => (
          <g key={x}>
            <rect x={x - 13} y={83} width={26} height={17} rx={7} fill={`url(#${uid}-lens)`} stroke="#0D0820" strokeWidth={2} />
            <path d={`M${x - 8} ${88} l7 -3`} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
            <path d={`M${x + 2} ${96} l7 -3`} stroke="#B98CFF" strokeWidth={1.8} strokeLinecap="round" opacity={0.7} />
          </g>
        ))}
        <path d="M96 89 Q100 86 104 89" fill="none" stroke="#0D0820" strokeWidth={2.4} />
        <path d="M70 88 L59 86 M130 88 L141 86" stroke="#0D0820" strokeWidth={2.4} strokeLinecap="round" />
      </g>
    );
  }
  if (id === "aviator") {
    const lens = "M-12 -5 C-12 -8 12 -8 12 -5 C12 3 7 9 0 9 C-7 9 -12 3 -12 -5Z";
    return (
      <g>
        {[83, 117].map((x, i) => (
          <g key={x} transform={`translate(${x} 93) ${i ? "scale(-1 1)" : ""}`}>
            <path d={lens} fill={`url(#${uid}-avi)`} stroke="#C9A04A" strokeWidth={1.6} />
            <path d="M-8 -4 l6 -2" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={0.75} />
            <path d="M3 4 l5 -3" stroke="#FFD0B0" strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
          </g>
        ))}
        <path d="M95 88 Q100 85.5 105 88 M93 85.6 Q100 83 107 85.6" fill="none" stroke="#C9A04A" strokeWidth={1.4} />
        <path d="M71 89 L59 87 M129 89 L141 87" stroke="#C9A04A" strokeWidth={1.8} strokeLinecap="round" />
      </g>
    );
  }
  const frame = id === "round" ? "#2A1A12" : "#FF3D7F";
  return (
    <g>
      {[83, 117].map((x) => (
        <g key={x}>
          {id === "round"
            ? <circle cx={x} cy={92} r={11.5} fill="#fff" fillOpacity={0.12} stroke={frame} strokeWidth={2.4} />
            : <rect x={x - 12.5} y={81} width={25} height={21} rx={5} fill="#fff" fillOpacity={0.12} stroke={frame} strokeWidth={3.4} />}
          <path d={`M${x - 6} ${86} l4 -2.5`} stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
        </g>
      ))}
      <path d="M94.5 90 Q100 86 105.5 90" fill="none" stroke={frame} strokeWidth={2.4} />
      <path d="M71.5 89 L59 87 M128.5 89 L141 87" stroke={frame} strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

/** Facial hair follows the head shape: stubble stays on the skin, a beard runs a little past the jaw. */
export function FacialHair({ id, color, head }: { id: FacialId; color: string; head: string }) {
  const uid = useUid();
  if (id === "none") return null;
  return (
    <>
      <clipPath id={`${uid}-beard`}><path d={head} transform="translate(100 88) scale(1.05 1.09) translate(-100 -88)" /></clipPath>
      <g clipPath={`url(#${uid}-${id === "stubble" ? "head" : "beard"})`}><FacialHairArt id={id} color={color} /></g>
    </>
  );
}

function FacialHairArt({ id, color }: { id: FacialId; color: string }) {
  const stache = "M85 112 C91 107 97 108 100 111 C103 108 109 107 115 112 C111 116 105 116 100 114 C95 116 89 116 85 112Z";
  if (id === "stubble") return (
    <g opacity={0.3}>
      <path d="M57 94 C58 114 66 128 78 136 C86 141 93 144 100 144 C107 144 114 141 122 136 C134 128 142 114 143 94 C136 112 124 122 112 125 C106 126 94 126 88 125 C76 122 64 112 57 94Z" fill={color} />
      <path d="M86 113 C92 110 108 110 114 113 C108 116 92 116 86 113Z" fill={color} />
    </g>
  );
  if (id === "mustache") return <Clay d={stache} fill={color} sh={0.6} />;
  if (id === "beard") return (
    <>
      <Clay d="M57 90 C57 114 64 128 78 137 C86 142 93 146 100 146 C107 146 114 142 122 137 C136 128 143 114 143 90 C138 106 130 115 121 119 C114 111 86 111 79 119 C70 115 62 106 57 90Z" fill={color} />
      <Line d="M86 133 C92 137 108 137 114 133" c={tone(color, -0.4)} w={1.6} o={0.4} />
      <Line d="M68 112 C72 120 78 126 84 129" c="#fff" w={1.4} o={0.25} />
      <Clay d={stache} fill={tone(color, -0.05)} sh={0.6} />
    </>
  );
  return null;
}

/* ================= Outfits ================= */

type Pal = readonly [string, string, string];
type OutfitArt = (p: Pal, uid: string, skinShade: string) => { under: ReactNode; over?: ReactNode; behind?: ReactNode };

const collarFlap = (fill: string, stitch: string) => {
  const l = "M86 150 L100 180 L80 175 L64 160 C70 154 78 151 86 150Z";
  return (
    <>
      <Clay d={l} fill={fill} sh={0.7} /><Clay d={mirror(l)} fill={fill} sh={0.7} />
      <Line d="M82 153 L96 175 L81 171 L69 160" c={stitch} w={0.9} o={0.9} dash="1.6 1.6" />
      <Line d={mirror("M82 153 L96 175 L81 171 L69 160")} c={stitch} w={0.9} o={0.9} dash="1.6 1.6" />
    </>
  );
};

export const OUTFITS: Record<OutfitId, OutfitArt> = {
  hoodie: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} />
        <Line d="M62 250 C64 200 72 192 82 192 L118 192 C128 192 136 200 138 250" c={tone(a, -0.35)} w={2.2} o={0.45} />
        <Line d="M64 214 C66 202 73 195 82 195" c="#fff" w={1.4} o={0.35} />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <Clay d="M58 164 C61 140 80 133 100 135 C120 133 139 140 142 164 C130 155 116 151 100 151 C84 151 70 155 58 164Z" fill={tone(a, 0.08)} />
        <path d="M72 157 C80 147 90 144 100 144 C110 144 120 147 128 157 C118 152 110 150 100 150 C90 150 82 152 72 157Z" fill={tone(a, -0.45)} opacity={0.45} />
        <Line d="M92 156 C91 168 90 178 91 188" c={c === "#B9A6FF" ? b : c} w={2.6} />
        <Line d="M108 156 C109 166 111 176 110 186" c={c === "#B9A6FF" ? b : c} w={2.6} />
        <rect x={89.6} y={186} width={3} height={6} rx={1.2} fill={METAL} stroke={METAL_D} strokeWidth={0.6} />
        <rect x={108.6} y={184} width={3} height={6} rx={1.2} fill={METAL} stroke={METAL_D} strokeWidth={0.6} />
        <circle cx={92} cy={156} r={2.2} fill={METAL} stroke={METAL_D} strokeWidth={0.7} />
        <circle cx={108} cy={156} r={2.2} fill={METAL} stroke={METAL_D} strokeWidth={0.7} />
      </>
    ),
  }),
  bomber: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} hl={1.3} />
        <Line d="M34 200 C42 182 56 170 74 164" c="#fff" w={3.2} o={0.35} />
        <Folds c={tone(a, -0.5)} />
        <Line d="M100 158 L100 250" c={METAL} w={3.4} cap="butt" />
        <Line d="M100 158 L100 250" c={METAL_D} w={3.4} dash="1.2 1.4" cap="butt" />
        <rect x={97.2} y={161} width={5.6} height={11} rx={2} fill={METAL} stroke={METAL_D} strokeWidth={0.8} />
        <Clay d={circ(46, 192, 9.5)} fill={c} />
        <path d={star(46, 192, 6, 2.6)} fill={b} />
        <Line d="M24 214 C28 206 34 200 40 198" c={b} w={4} o={0.9} />
      </>
    ),
    over: (
      <>
        <path d="M68 163 C78 150 122 150 132 163" fill="none" stroke={b} strokeWidth={10} strokeLinecap="round" />
        <path d="M68 163 C78 150 122 150 132 163" fill="none" stroke="#000" strokeOpacity={0.14} strokeWidth={10} strokeDasharray="0.9 2.2" />
        <path d="M70 166 C80 154 120 154 130 166" fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
        <path d="M67 160 C77 147 123 147 133 160" fill="none" stroke={c} strokeWidth={1.4} strokeLinecap="round" />
      </>
    ),
  }),
  denim: ([a, b, c], _uid, skin) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} />
        <path d="M84 151 L100 182 L116 151 C110 154 90 154 84 151Z" fill={b === "#FFFFFF" ? "#F4F1EA" : b} />
        <path d="M90 151 C94 157 106 157 110 151" fill={skin} opacity={0.6} />
        <Line d="M100 182 L100 250" c={tone(a, -0.4)} w={1.6} />
        <Btn x={100} y={192} /><Btn x={100} y={206} />
        {[56, 120].map((x) => (
          <g key={x}>
            <Clay d={`M${x} 180 h24 v16 c-8 3 -16 3 -24 0Z`} fill={tone(a, -0.06)} sh={0.6} />
            <path d={`M${x} 180 h24 l-2 7 h-20Z`} fill={tone(a, -0.18)} />
            <Line d={`M${x + 2} 183 h20`} c={c} w={0.9} dash="1.6 1.4" />
            <Line d={`M${x + 2} 190 v6 M${x + 22} 190 v6`} c={c} w={0.9} dash="1.6 1.4" />
            <Btn x={x + 12} y={186} r={1.8} />
          </g>
        ))}
        <Line d="M56 160 C50 176 46 194 44 214" c={c} w={0.9} dash="1.8 1.6" />
        <Line d="M144 160 C150 176 154 194 156 214" c={c} w={0.9} dash="1.8 1.6" />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: collarFlap(tone(a, 0.08), c),
  }),
  tee: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} />
        <path d={star(100, 192, 15, 6.4)} fill={b} />
        <path d={star(100, 191, 12.5, 5.2)} fill={c} />
        <path d={sparkle(78, 178, 5)} fill={b} />
        <path d={sparkle(124, 204, 4)} fill={b} />
        <Line d="M34 198 C40 202 46 206 50 214" c={tone(a, -0.4)} w={2} o={0.3} />
        <Line d="M166 198 C160 202 154 206 150 214" c={tone(a, -0.4)} w={2} o={0.3} />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <path d="M80 151 C86 162 114 162 120 151" fill="none" stroke={b} strokeWidth={5} strokeLinecap="round" />
        <path d="M80 151 C86 162 114 162 120 151" fill="none" stroke="#000" strokeOpacity={0.12} strokeWidth={5} strokeDasharray="0.8 1.8" />
      </>
    ),
  }),
  turtleneck: ([a, b, c]) => {
    const cable = (x: number) => Array.from({ length: 5 }, (_, i) => 164 + i * 11).map((y) => (
      <g key={y}><Line d={`M${x - 5} ${y} C${x + 5} ${y + 3} ${x + 5} ${y + 8} ${x - 5} ${y + 11}`} c={tone(a, -0.4)} w={2.4} o={0.32} /><Line d={`M${x + 5} ${y} C${x - 5} ${y + 3} ${x - 5} ${y + 8} ${x + 5} ${y + 11}`} c="#fff" w={1.6} o={0.25} /></g>
    ));
    return {
      under: (
        <>
          <Clay d={TORSO} fill={a} />
          {cable(74)}{cable(126)}
          <Line d="M100 162 L100 250" c={tone(a, -0.4)} w={1.4} o={0.3} dash="1 3" />
          <Line d="M40 196 l6 3 M38 204 l6 3" c={b} w={1.6} o={0.6} />
          <Folds c={tone(a, -0.5)} />
          <Dot x={152} y={180} r={2} c={c} o={0.9} />
        </>
      ),
      over: (
        <>
          <Clay d="M83 120 C90 125 110 125 117 120 L120 157 C110 163 90 163 80 157Z" fill={tone(a, 0.04)} />
          {Array.from({ length: 9 }, (_, i) => 84 + i * 4).map((x) => <Line key={x} d={`M${x} 124 L${x - (100 - x) * 0.05} 158`} c={tone(a, -0.45)} w={1.2} o={0.22} />)}
          <Line d="M82 136 C92 141 108 141 118 136" c={tone(a, -0.45)} w={2} o={0.3} />
          <Line d="M81 148 C92 153 108 153 119 148" c={tone(a, -0.45)} w={2} o={0.3} />
        </>
      ),
    };
  },
  kurta: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} />
        {[[60, 176], [140, 176], [52, 200], [148, 200], [74, 206], [126, 206], [84, 180], [116, 180]].map(([x, y], i) => <path key={i} d={sparkle(x!, y!, 3)} fill={b} opacity={0.85} />)}
        <Clay d="M95 154 L105 154 L105 250 L95 250Z" fill={b} sh={0.6} />
        {Array.from({ length: 10 }, (_, i) => 158 + i * 6).map((y) => <g key={y}><Dot x={91.5} y={y} r={0.9} c={c} /><Dot x={108.5} y={y} r={0.9} c={c} /></g>)}
        <Btn x={100} y={166} r={2.3} c={GOLD} ring={GOLD_D} /><Btn x={100} y={178} r={2.3} c={GOLD} ring={GOLD_D} /><Btn x={100} y={190} r={2.3} c={GOLD} ring={GOLD_D} />
        {[72, 128].map((x) => <g key={x}><path d={`M${x} 194 c-5 -4 -5 -11 0 -13 c5 2 6 8 0 13Z`} fill="none" stroke={b} strokeWidth={1.4} /><Dot x={x} y={186} r={1.3} c={c} /></g>)}
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <Clay d="M84 145 C92 149 108 149 116 145 L117 156 C108 160 92 160 83 156Z" fill={b} />
        {Array.from({ length: 8 }, (_, i) => 87 + i * 3.7).map((x) => <Dot key={x} x={x} y={152.5} r={0.8} c={c} />)}
      </>
    ),
  }),
  overalls: ([a, b, c]) => {
    const tee = b === "#FFFFFF" ? "#FFF7E8" : b;
    return {
      under: (
        <>
          <Clay d={TORSO} fill={tee} />
          <Folds c={tone(tee, -0.5)} />
          <Clay d="M70 178 L130 178 L132 250 L68 250Z" fill={a} />
          <Clay d="M54 158 L67 153 L80 180 L71 182Z" fill={a} sh={0.5} />
          <Clay d={mirror("M54 158 L67 153 L80 180 L71 182Z")} fill={a} sh={0.5} />
          <Line d="M58 158 L74 180 M142 158 L126 180" c={c} w={0.9} dash="1.6 1.4" />
          <Clay d="M88 188 h24 v15 c-8 3 -16 3 -24 0Z" fill={tone(a, -0.08)} sh={0.5} />
          <Line d="M90 191 h20" c={c} w={0.9} dash="1.6 1.4" />
          <Line d="M72 182 L72 250 M128 182 L128 250" c={c} w={0.9} dash="1.6 1.4" />
          {[72, 128].map((x) => <g key={x}><rect x={x - 4.5} y={174} width={9} height={9} rx={2.2} fill={GOLD} stroke={GOLD_D} strokeWidth={1} /><rect x={x - 2} y={176.5} width={4} height={4} rx={1} fill={tone(a, -0.2)} /></g>)}
        </>
      ),
      over: <path d="M80 151 C86 161 114 161 120 151" fill="none" stroke={tone(tee, -0.12)} strokeWidth={4.5} strokeLinecap="round" />,
    };
  },
  flannel: ([a, b, c], uid, skin) => ({
    under: (
      <>
        <defs>
          <pattern id={`${uid}-check`} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="6" fill={b} opacity={0.28} />
            <rect width="6" height="16" fill={b} opacity={0.28} />
            <rect width="6" height="6" fill="#1a0b2e" opacity={0.22} />
            <rect y="11" width="16" height="1" fill={c} opacity={0.55} />
            <rect x="11" width="1" height="16" fill={c} opacity={0.55} />
          </pattern>
        </defs>
        <Clay d={TORSO} fill={a}><path d={TORSO} fill={`url(#${uid}-check)`} /></Clay>
        <path d="M88 151 L100 172 L112 151Z" fill={skin} />
        <Line d="M100 172 L100 250" c={tone(a, -0.45)} w={1.6} />
        <Btn x={100} y={182} r={2.2} c="#F7F1E6" ring={tone(a, -0.4)} /><Btn x={100} y={198} r={2.2} c="#F7F1E6" ring={tone(a, -0.4)} /><Btn x={100} y={212} r={2.2} c="#F7F1E6" ring={tone(a, -0.4)} />
        <Folds c={tone(a, -0.6)} />
      </>
    ),
    over: (
      <>
        <Clay d="M86 149 L99 172 L82 174 L70 158Z" fill={tone(a, -0.12)} sh={0.6} />
        <Clay d={mirror("M86 149 L99 172 L82 174 L70 158Z")} fill={tone(a, -0.12)} sh={0.6} />
      </>
    ),
  }),
  raincoat: ([a, b, c]) => ({
    behind: <Clay d="M56 166 C58 138 78 128 100 130 C122 128 142 138 144 166 C130 156 116 152 100 152 C84 152 70 156 56 166Z" fill={tone(a, -0.12)} />,
    under: (
      <>
        <Clay d={TORSO} fill={a} hl={1.5} />
        <Line d="M30 206 C38 184 54 170 76 163" c="#fff" w={4.5} o={0.5} />
        <Line d="M36 212 C42 198 50 188 60 182" c="#fff" w={2.2} o={0.4} />
        <Line d="M106 158 L106 250" c={tone(a, -0.35)} w={1.6} o={0.6} />
        {[172, 188, 204].map((y) => <g key={y}><circle cx={113} cy={y} r={3.6} fill={b} stroke={tone(b, -0.3)} strokeWidth={1} /><circle cx={112} cy={y - 1} r={1.1} fill="#fff" opacity={0.7} /></g>)}
        <Line d="M54 198 h22 M124 198 h22" c={tone(a, -0.35)} w={2.6} />
        <Line d="M54 201 h22 M124 201 h22" c={c} w={0.9} dash="1.6 1.4" />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <Clay d="M86 150 C78 156 68 160 58 162 C64 172 80 176 92 170 L100 160Z" fill={tone(a, 0.06)} />
        <Clay d={mirror("M86 150 C78 156 68 160 58 162 C64 172 80 176 92 170 L100 160Z")} fill={tone(a, 0.06)} />
        <Line d="M60 163 C66 171 80 174 91 169" c={c} w={1} dash="1.6 1.4" />
        <Line d={mirror("M60 163 C66 171 80 174 91 169")} c={c} w={1} dash="1.6 1.4" />
      </>
    ),
  }),
  varsity: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} />
        <Clay d="M14 250 C16 186 30 166 54 156 C58 176 60 196 60 250Z" fill={b} />
        <Clay d={mirror("M14 250 C16 186 30 166 54 156 C58 176 60 196 60 250Z")} fill={b} />
        <Line d="M54 156 C58 176 60 196 60 250" c={c} w={1.6} />
        <Line d={mirror("M54 156 C58 176 60 196 60 250")} c={c} w={1.6} />
        {[168, 182, 196, 210].map((y) => <Btn key={y} x={100} y={y} r={2.4} c={c} ring={tone(c, -0.35)} />)}
        <text x={78} y={204} textAnchor="middle" fontSize={26} fontWeight={900} fill={c} stroke={b} strokeWidth={3} paintOrder="stroke" fontFamily="ui-rounded, system-ui, sans-serif">Q</text>
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <path d="M68 163 C78 150 122 150 132 163" fill="none" stroke={b} strokeWidth={10} strokeLinecap="round" />
        <path d="M68 163 C78 150 122 150 132 163" fill="none" stroke="#000" strokeOpacity={0.16} strokeWidth={10} strokeDasharray="0.9 2.2" />
        <path d="M70 165 C80 153 120 153 130 165" fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
      </>
    ),
  }),
  tracksuit: ([a, b, c]) => ({
    under: (
      <>
        <Clay d={TORSO} fill={a} hl={1.2} />
        {["M64 157 C50 163 38 180 32 250", "M71 159 C58 167 46 184 40 250"].map((d) => <g key={d}><Line d={d} c={b} w={4.2} cap="butt" /><Line d={mirror(d)} c={b} w={4.2} cap="butt" /></g>)}
        <Line d="M100 158 L100 250" c={METAL} w={3} cap="butt" />
        <Line d="M100 158 L100 250" c={METAL_D} w={3} dash="1.2 1.4" cap="butt" />
        <Line d="M58 214 C60 206 62 200 66 196" c={c} w={1.2} o={0.9} />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
    over: (
      <>
        <Clay d="M84 138 C92 142 108 142 116 138 L121 158 C110 163 90 163 79 158Z" fill={tone(a, 0.05)} />
        <Line d="M84 138 C92 142 108 142 116 138" c={c} w={1.8} />
        <Line d="M100 141 L100 160" c={METAL_D} w={2.6} dash="1.2 1.4" cap="butt" />
        <rect x={97.5} y={148} width={5} height={9} rx={1.8} fill={METAL} stroke={METAL_D} strokeWidth={0.8} />
      </>
    ),
  }),
  cardigan: ([a, b, c], uid) => ({
    under: (
      <>
        <defs>
          <pattern id={`${uid}-knit`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 1 L3 4 L6 1" fill="none" stroke="#1a0b2e" strokeOpacity={0.12} strokeWidth={1} />
          </pattern>
        </defs>
        <Clay d={TORSO} fill={a}><path d={TORSO} fill={`url(#${uid}-knit)`} /></Clay>
        <Clay d="M86 151 L100 198 L114 151 C108 154 92 154 86 151Z" fill={b === "#14624F" ? "#FFF6DC" : b} sh={0.5} />
        <Line d="M86 151 L100 198 L114 151" c={tone(a, -0.18)} w={5} />
        <Line d="M86 151 L100 198 L114 151" c="#000" w={5} o={0.12} dash="0.8 1.8" />
        <Btn x={103} y={190} r={2.3} c={c} ring={tone(c, -0.4)} /><Btn x={100} y={204} r={2.3} c={c} ring={tone(c, -0.4)} /><Btn x={100} y={214} r={2.3} c={c} ring={tone(c, -0.4)} />
        <Line d="M58 196 h20 v16 M122 196 h20 v16" c={tone(a, -0.3)} w={1.4} o={0.6} />
        <Folds c={tone(a, -0.5)} />
      </>
    ),
  }),
  breton: ([a, b, c], uid) => ({
    under: (
      <>
        <defs>
          <pattern id={`${uid}-stripe`} width="12" height="12" patternUnits="userSpaceOnUse" y="2">
            <rect width="12" height="5" fill={a} />
          </pattern>
        </defs>
        <Clay d={TORSO} fill={b === "#FFE6D6" ? "#FFF8F0" : b}><path d={TORSO} fill={`url(#${uid}-stripe)`} /></Clay>
        <Clay d="M118 182 h18 v16 c-6 2 -12 2 -18 0Z" fill={c} sh={0.5} />
        <path d={sparkle(127, 190, 4)} fill="#fff" opacity={0.9} />
        <Folds c="#1a0b2e" />
      </>
    ),
    over: <path d="M70 154 C84 161 116 161 130 154" fill="none" stroke="#FFF8F0" strokeWidth={4} strokeLinecap="round" />,
  }),
  leather: ([a, b, c]) => {
    const hide = "#26212E", hideL = "#3A3346", metal = METAL;
    return {
      under: (
        <>
          <Clay d={TORSO} fill={a} />
          <Clay d="M8 250 L14 214 C16 176 48 151 92 151 L92 162 L104 250Z" fill={hide} hl={1.4} />
          <Clay d="M192 250 L186 214 C184 176 152 151 108 151 L108 162 L110 250Z" fill={hide} hl={1.2} />
          {/* asymmetric zip, chest pocket, studs */}
          <Line d="M110 162 L110 250" c={metal} w={3} cap="butt" />
          <Line d="M110 162 L110 250" c={METAL_D} w={3} dash="1.2 1.4" cap="butt" />
          <rect x={107.4} y={172} width={5.2} height={10} rx={1.8} fill={metal} stroke={METAL_D} strokeWidth={0.8} />
          <Line d="M62 186 L84 180" c={metal} w={2.4} cap="butt" />
          <rect x={80} y={178} width={3.6} height={6} rx={1} fill={metal} transform="rotate(-15 82 181)" />
          <Line d="M30 204 C38 186 52 172 70 164" c="#fff" w={3.6} o={0.3} />
          <Line d="M170 204 C162 186 148 172 130 164" c="#fff" w={2.4} o={0.18} />
          <Line d="M40 210 C44 220 46 232 46 250" c={hideL} w={2} o={0.8} />
          <Line d="M160 210 C156 220 154 232 154 250" c={hideL} w={2} o={0.8} />
          <path d={sparkle(100, 196, 5)} fill={c} opacity={0.9} />
          <Line d="M92 200 C96 204 104 204 108 200" c={b} w={1.4} o={0.6} />
        </>
      ),
      over: (
        <>
          {/* wide notched lapels */}
          <Clay d="M88 150 L98 176 L84 186 L70 166 L62 168 C66 158 76 152 88 150Z" fill={hideL} sh={0.6} hl={1.3} />
          <Clay d="M112 150 L106 168 L124 192 L136 168 L138 166 C134 156 124 152 112 150Z" fill={hideL} sh={0.6} hl={1.3} />
          <Btn x={74} y={170} r={2} c={metal} ring={METAL_D} />
          <Btn x={130} y={174} r={2} c={metal} ring={METAL_D} />
          <path d="M80 151 C86 160 114 160 120 151" fill="none" stroke={tone(a, -0.15)} strokeWidth={3.4} strokeLinecap="round" />
        </>
      ),
    };
  },
  floral: ([a, b, c], uid, skin) => ({
    under: (
      <>
        <defs>
          <pattern id={`${uid}-flower`} width="26" height="26" patternUnits="userSpaceOnUse">
            {[[6, 7], [19, 20]].map(([x, y], k) => (
              <g key={k}>
                {[0, 72, 144, 250, 288].map((deg) => <circle key={deg} cx={x! + 3.4 * Math.cos((deg * Math.PI) / 180)} cy={y! + 3.4 * Math.sin((deg * Math.PI) / 180)} r={2.6} fill={b} />)}
                <circle cx={x} cy={y} r={1.8} fill={c} />
              </g>
            ))}
          </pattern>
        </defs>
        <Clay d={TORSO} fill={a}><path d={TORSO} fill={`url(#${uid}-flower)`} /></Clay>
        <path d="M88 151 L100 172 L112 151Z" fill={skin} />
        <Line d="M100 172 L100 250" c={tone(a, -0.45)} w={1.6} />
        <Btn x={100} y={184} r={2.2} c="#FFF" ring={tone(a, -0.4)} /><Btn x={100} y={200} r={2.2} c="#FFF" ring={tone(a, -0.4)} />
        <Folds c={tone(a, -0.6)} />
      </>
    ),
    over: collarFlap(tone(a, -0.08), b),
  }),
};
