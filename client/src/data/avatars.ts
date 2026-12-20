/**
 * Living profile avatars: the option tables, the 15-character library, the profile shape
 * and the pure mood rules. Drawings are in components/avatar; the spec is the `avatars`
 * skill (.claude/skills/avatars/SKILL.md). Workspace users only, never the client portal.
 */

export type AvatarMood = "idle" | "hello" | "typing" | "thinking" | "paying" | "celebrate" | "sleepy" | "wake" | "sneeze";

/* ---------- Colour tables (avatars keep these in both themes) ---------- */

export const skins = {
  porcelain: { label: "Porcelain", base: "#FFE4D6", shade: "#F0B79E", lip: "#D9696E" },
  peach: { label: "Peach", base: "#FBCFAE", shade: "#E3A07A", lip: "#C95D5C" },
  honey: { label: "Honey", base: "#EDB98A", shade: "#CC8C5C", lip: "#B3524B" },
  caramel: { label: "Caramel", base: "#D39867", shade: "#AF703F", lip: "#9A4537" },
  cocoa: { label: "Cocoa", base: "#A46A44", shade: "#7D4B2B", lip: "#6C2D25" },
  espresso: { label: "Espresso", base: "#6F452D", shade: "#4F2F1C", lip: "#4A1D17" },
  clay: { label: "Clay", base: "#F2EDFF", shade: "#CDBFF3", lip: "#A877D9" },
} as const;
export type SkinId = keyof typeof skins;

export const eyeColors = {
  brown: { label: "Brown", iris: "#6B3A17" },
  dark: { label: "Dark", iris: "#2B1A12" },
  hazel: { label: "Hazel", iris: "#8C6A22" },
  green: { label: "Green", iris: "#2F8F5B" },
  blue: { label: "Blue", iris: "#2F6FD6" },
  violet: { label: "Violet", iris: "#6B43D6" },
} as const;
export type EyeId = keyof typeof eyeColors;

export const hairColors = {
  jet: { label: "Jet", hex: "#221C2B" },
  espresso: { label: "Espresso", hex: "#3E2A20" },
  chestnut: { label: "Chestnut", hex: "#7A4527" },
  auburn: { label: "Auburn", hex: "#A8402A" },
  ginger: { label: "Ginger", hex: "#E5782A" },
  golden: { label: "Golden", hex: "#E9B347" },
  platinum: { label: "Platinum", hex: "#EFE4C6" },
  silver: { label: "Silver", hex: "#C5CAD6" },
  bubblegum: { label: "Bubblegum", hex: "#FF6FB1" },
  lilac: { label: "Lilac", hex: "#B28BFF" },
  teal: { label: "Teal", hex: "#22BFB0" },
  electric: { label: "Electric", hex: "#3D6BFF" },
} as const;
export type HairColorId = keyof typeof hairColors;

/** Solid paints for hats and hijabs. */
export const paints = {
  violet: { label: "Violet", hex: "#7B4DFF" },
  sunshine: { label: "Sunshine", hex: "#FFC928" },
  coral: { label: "Coral", hex: "#FF6B5B" },
  mint: { label: "Mint", hex: "#2FD58E" },
  sky: { label: "Sky", hex: "#3DA5FF" },
  bubblegum: { label: "Bubblegum", hex: "#FF6FB1" },
  tangerine: { label: "Tangerine", hex: "#FF8A1F" },
  cobalt: { label: "Cobalt", hex: "#2B50E8" },
  cherry: { label: "Cherry", hex: "#E11D48" },
  teal: { label: "Teal", hex: "#14B8A6" },
  rose: { label: "Dusty rose", hex: "#F08BB4" },
  ink: { label: "Ink", hex: "#262338" },
} as const;
export type PaintId = keyof typeof paints;

/** Outfit palettes: [main, second, accent]. Main is the fabric, second contrasts, accent is for stitches, prints and buttons. */
export const palettes = {
  sunshine: { label: "Sunshine", c: ["#FFC928", "#7B4DFF", "#21C7B7"] },
  grape: { label: "Grape", c: ["#7B4DFF", "#FFD23F", "#FF6FB1"] },
  coral: { label: "Coral", c: ["#FF6B5B", "#FFE6D6", "#2D3A8C"] },
  mint: { label: "Mint", c: ["#2FD58E", "#14624F", "#FFE066"] },
  sky: { label: "Sky", c: ["#3DA5FF", "#FFFFFF", "#FF8A3D"] },
  bubblegum: { label: "Bubblegum", c: ["#FF6FB1", "#FFF0F6", "#5B2A86"] },
  tangerine: { label: "Tangerine", c: ["#FF8A1F", "#1F2150", "#FFD84D"] },
  cobalt: { label: "Cobalt", c: ["#2B50E8", "#FF5D73", "#F6F6F6"] },
  forest: { label: "Forest", c: ["#2F9E44", "#F4E4BC", "#E2512A"] },
  lemon: { label: "Lemon", c: ["#E4F23E", "#3A2F5B", "#FF4D8D"] },
  teal: { label: "Teal", c: ["#14B8A6", "#FFE58A", "#7C3AED"] },
  cherry: { label: "Cherry", c: ["#E11D48", "#FFE1E6", "#1E1B3A"] },
  cloud: { label: "Cloud", c: ["#F4EFFF", "#7B4DFF", "#B9A6FF"] },
} as const;
export type PaletteId = keyof typeof palettes;

export const backdrops = {
  lavender: { label: "Lavender", c: ["#D9C8FF", "#8B5CF6"] },
  peach: { label: "Peach", c: ["#FFE0C2", "#FF8A5B"] },
  mint: { label: "Mint", c: ["#C9FBE3", "#22C38E"] },
  sky: { label: "Sky", c: ["#CDEBFF", "#3D8BFF"] },
  lemon: { label: "Lemon", c: ["#FFF6B8", "#FFC21A"] },
  bubblegum: { label: "Bubblegum", c: ["#FFD3E8", "#FF5CA8"] },
  sunset: { label: "Sunset", c: ["#FFD27A", "#FF4F7B"] },
  ocean: { label: "Ocean", c: ["#9FF3E8", "#1D74D8"] },
  lime: { label: "Lime", c: ["#EEFFB0", "#7ACC29"] },
  candy: { label: "Candy", c: ["#FFC9F0", "#9B6BFF"] },
  midnight: { label: "Midnight", c: ["#5B5BD6", "#17153A"] },
  clay: { label: "Clay", c: ["#F3F0FA", "#BDB4D6"] },
} as const;
export type BackdropId = keyof typeof backdrops;

/* ---------- Options ---------- */

export const hairStyles = ["fade", "slick", "quiff", "sidepart", "crop", "buzz", "manbun", "spiky", "curly", "afro", "waves", "long", "bob", "ponytail", "buns", "bald"] as const;
export type HairId = (typeof hairStyles)[number];
export const hairLabels: Record<HairId, string> = { fade: "Fade", slick: "Slick back", manbun: "Man bun", waves: "Waves", crop: "Crop", buzz: "Buzz", quiff: "Quiff", sidepart: "Side part", spiky: "Spiky", curly: "Curly", afro: "Afro", bob: "Bob", long: "Long", ponytail: "Ponytail", buns: "Space buns", bald: "Bald" };

export const outfits = ["leather", "hoodie", "bomber", "denim", "tee", "turtleneck", "kurta", "overalls", "flannel", "raincoat", "varsity", "tracksuit", "cardigan", "breton", "floral"] as const;
export type OutfitId = (typeof outfits)[number];
export const outfitLabels: Record<OutfitId, string> = { leather: "Leather jacket", hoodie: "Hoodie", bomber: "Bomber", denim: "Denim jacket", tee: "Star tee", turtleneck: "Cable knit", kurta: "Kurta", overalls: "Overalls", flannel: "Flannel", raincoat: "Raincoat", varsity: "Varsity", tracksuit: "Tracksuit", cardigan: "Cardigan", breton: "Breton", floral: "Flower shirt" };

export const headwears = ["none", "cap", "beanie", "bucket", "beret", "headphones", "hijab"] as const;
export type HeadwearId = (typeof headwears)[number];
export const headwearLabels: Record<HeadwearId, string> = { none: "None", cap: "Cap", beanie: "Beanie", bucket: "Bucket hat", beret: "Beret", headphones: "Headphones", hijab: "Hijab" };

export const eyewears = ["none", "aviator", "shades", "round", "square"] as const;
export type EyewearId = (typeof eyewears)[number];
export const eyewearLabels: Record<EyewearId, string> = { none: "None", aviator: "Aviators", round: "Round", shades: "Shades", square: "Bold frames" };

export const facials = ["none", "stubble", "beard", "mustache"] as const;
export type FacialId = (typeof facials)[number];
export const facialLabels: Record<FacialId, string> = { none: "None", stubble: "Stubble", beard: "Beard", mustache: "Moustache" };

export const extrasList = ["lashes", "chain", "freckles", "hoops", "studs", "bindi"] as const;
export type ExtraId = (typeof extrasList)[number];
export const extraLabels: Record<ExtraId, string> = { lashes: "Lashes and tint", chain: "Gold chain", freckles: "Freckles", hoops: "Hoops", studs: "Star studs", bindi: "Bindi" };

/* Face: what makes each character look like themselves, not one template in different clothes. */
export const jaws = ["sculpted", "square", "oval", "heart", "long"] as const;
export type JawId = (typeof jaws)[number];
export const jawLabels: Record<JawId, string> = { sculpted: "Sculpted", square: "Strong jaw", oval: "Oval", heart: "Heart", long: "Long" };

export const eyeShapes = ["almond", "hooded", "fox", "deep", "soft"] as const;
export type EyeShapeId = (typeof eyeShapes)[number];
export const eyeShapeLabels: Record<EyeShapeId, string> = { almond: "Almond", hooded: "Hooded", fox: "Lifted", deep: "Deep-set", soft: "Soft" };

export const browStyles = ["straight", "thick", "arched", "angled", "fine"] as const;
export type BrowId = (typeof browStyles)[number];
export const browLabels: Record<BrowId, string> = { straight: "Straight", thick: "Bold", arched: "Arched", angled: "Angled", fine: "Fine" };

export const noses = ["straight", "strong", "aquiline", "broad", "fine"] as const;
export type NoseId = (typeof noses)[number];
export const noseLabels: Record<NoseId, string> = { straight: "Straight", strong: "Strong", aquiline: "Roman", broad: "Broad", fine: "Fine" };

export const lipStyles = ["classic", "full", "smirk", "firm"] as const;
export type LipId = (typeof lipStyles)[number];
export const lipLabels: Record<LipId, string> = { classic: "Half-smile", full: "Full", smirk: "Smirk", firm: "Firm" };

/** Non-human characters (creatures.tsx): flat shapes with googly eyes, and block faces. No backdrop. */
export const creatures = ["zap", "drop", "moon", "burst", "noodle", "bean", "leaf", "cloud", "beam", "stack", "wonk", "meh", "grit", "chomp"] as const;
export type CreatureId = (typeof creatures)[number];
export const creatureLabels: Record<CreatureId, string> = { zap: "Bolt", drop: "Drop", moon: "Moon", burst: "Burst", noodle: "Noodle", bean: "Bean", leaf: "Leaf", cloud: "Cloud", beam: "Smiley block", stack: "Deadpan block", wonk: "Odd-eyed block", meh: "Unbothered block", grit: "Fierce block", chomp: "Grinning block" };

export interface AvatarConfig {
  /** Set for a creature; its body takes the palette's main colour. */
  creature?: CreatureId | undefined;
  skin: SkinId;
  eyes: EyeId;
  hair: HairId;
  hairColor: HairColorId;
  outfit: OutfitId;
  palette: PaletteId;
  headwear: HeadwearId;
  headwearColor: PaintId;
  eyewear: EyewearId;
  facial: FacialId;
  jaw: JawId;
  eyeShape: EyeShapeId;
  brows: BrowId;
  nose: NoseId;
  lips: LipId;
  extras: ExtraId[];
  backdrop: BackdropId;
}

/* ---------- The library: 15 original characters ---------- */

export interface AvatarPreset { id: string; name: string; vibe: string; config: AvatarConfig }

const a = (c: Partial<AvatarConfig> & Pick<AvatarConfig, "skin" | "hair" | "outfit" | "palette" | "backdrop">): AvatarConfig => ({
  eyes: "brown", hairColor: "jet", headwear: "none", headwearColor: "violet", eyewear: "none", facial: "none",
  jaw: "oval", eyeShape: "almond", brows: "straight", nose: "straight", lips: "classic", extras: [], ...c,
});

export const avatarLibrary: AvatarPreset[] = [
  { id: "kabir", name: "Kabir", vibe: "Sharp fade, gold chain, sunshine hoodie", config: a({ jaw: "sculpted", eyeShape: "fox", brows: "thick", nose: "strong", lips: "smirk", skin: "caramel", hair: "fade", outfit: "hoodie", palette: "sunshine", facial: "stubble", extras: ["chain"], eyes: "dark", backdrop: "lavender" }) },
  { id: "zoya", name: "Zoya", vibe: "Glossy waves, coral knit, gold hoops", config: a({ jaw: "heart", eyeShape: "soft", brows: "arched", nose: "fine", lips: "full", skin: "honey", hair: "waves", outfit: "turtleneck", palette: "coral", extras: ["lashes", "hoops"], eyes: "brown", backdrop: "sky" }) },
  { id: "mira", name: "Mira", vibe: "Auburn waves, sky denim", config: a({ jaw: "oval", eyeShape: "almond", brows: "fine", nose: "fine", lips: "classic", skin: "peach", hair: "waves", hairColor: "auburn", eyes: "green", outfit: "denim", palette: "sky", extras: ["lashes", "studs", "freckles"], backdrop: "peach" }) },
  { id: "dev", name: "Dev", vibe: "Fade, headphones, cobalt bomber", config: a({ jaw: "square", eyeShape: "hooded", brows: "straight", nose: "broad", lips: "firm", skin: "cocoa", hair: "fade", outfit: "bomber", palette: "cobalt", headwear: "headphones", headwearColor: "bubblegum", facial: "stubble", eyes: "dark", backdrop: "sunset" }) },
  { id: "tara", name: "Tara", vibe: "Sleek lilac bob, rainy-day yellow", config: a({ jaw: "heart", eyeShape: "fox", brows: "fine", nose: "fine", lips: "classic", skin: "porcelain", hair: "bob", hairColor: "lilac", eyes: "violet", outfit: "raincoat", palette: "sunshine", extras: ["lashes"], backdrop: "ocean" }) },
  { id: "rohan", name: "Rohan", vibe: "Slick back, full beard, cherry flannel", config: a({ jaw: "square", eyeShape: "deep", brows: "thick", nose: "aquiline", lips: "classic", skin: "honey", hair: "slick", hairColor: "espresso", outfit: "flannel", palette: "cherry", facial: "beard", backdrop: "lime" }) },
  { id: "ana", name: "Ana", vibe: "Golden ponytail, denim overalls", config: a({ jaw: "oval", eyeShape: "soft", brows: "arched", nose: "fine", lips: "classic", skin: "peach", hair: "ponytail", hairColor: "golden", eyes: "blue", outfit: "overalls", palette: "sky", extras: ["lashes"], backdrop: "bubblegum" }) },
  { id: "leo", name: "Leo", vibe: "Ginger quiff, varsity orange", config: a({ jaw: "long", eyeShape: "almond", brows: "angled", nose: "strong", lips: "smirk", skin: "porcelain", hair: "quiff", hairColor: "ginger", eyes: "hazel", outfit: "varsity", palette: "tangerine", facial: "stubble", backdrop: "sky" }) },
  { id: "noor", name: "Noor", vibe: "Rose hijab, mint cardigan", config: a({ jaw: "oval", eyeShape: "fox", brows: "arched", nose: "fine", lips: "full", skin: "caramel", hair: "long", outfit: "cardigan", palette: "mint", headwear: "hijab", headwearColor: "rose", extras: ["lashes"], eyes: "dark", backdrop: "candy" }) },
  { id: "sam", name: "Sam", vibe: "Buzz cut, shades, gold chain, grape tracksuit", config: a({ jaw: "sculpted", eyeShape: "hooded", brows: "angled", nose: "broad", lips: "smirk", skin: "espresso", hair: "buzz", outfit: "tracksuit", palette: "grape", eyewear: "shades", facial: "stubble", extras: ["chain"], backdrop: "lemon" }) },
  { id: "ishaan", name: "Ishaan", vibe: "Side part, moustache, teal kurta", config: a({ jaw: "long", eyeShape: "deep", brows: "thick", nose: "aquiline", lips: "firm", skin: "caramel", hair: "sidepart", outfit: "kurta", palette: "teal", facial: "mustache", eyes: "dark", backdrop: "sunset" }) },
  { id: "priya", name: "Priya", vibe: "Long waves, bindi, flower shirt", config: a({ jaw: "heart", eyeShape: "almond", brows: "arched", nose: "straight", lips: "full", skin: "honey", hair: "waves", outfit: "floral", palette: "grape", extras: ["lashes", "bindi", "studs"], eyes: "dark", backdrop: "mint" }) },
  { id: "kai", name: "Kai", vibe: "Man bun, aviators, leather jacket", config: a({ jaw: "sculpted", eyeShape: "hooded", brows: "straight", nose: "strong", lips: "smirk", skin: "peach", hair: "manbun", hairColor: "espresso", outfit: "leather", palette: "lemon", eyewear: "aviator", facial: "stubble", backdrop: "candy" }) },
  { id: "juno", name: "Juno", vibe: "Big afro, breton stripes", config: a({ jaw: "oval", eyeShape: "soft", brows: "fine", nose: "broad", lips: "full", skin: "cocoa", hair: "afro", hairColor: "espresso", outfit: "breton", palette: "coral", extras: ["lashes", "hoops"], eyes: "dark", backdrop: "lemon" }) },
  { id: "pip", name: "Pip", vibe: "Soft clay, violet cap, star tee", config: a({ skin: "clay", hair: "bald", outfit: "tee", palette: "cloud", headwear: "cap", headwearColor: "violet", eyes: "violet", backdrop: "lavender" }) },
];

/** Creatures: original non-human characters, alive in every mood. New accounts start with one. */
const cr = (creature: CreatureId, palette: PaletteId, backdrop: BackdropId): AvatarConfig => ({ ...a({ skin: "clay", hair: "bald", outfit: "tee", palette, backdrop }), creature });

export const creatureLibrary: AvatarPreset[] = [
  { id: "volt", name: "Volt", vibe: "A bolt of energy", config: cr("zap", "sunshine", "clay") },
  { id: "dew", name: "Dew", vibe: "Cool, calm drop", config: cr("drop", "sky", "clay") },
  { id: "luna", name: "Luna", vibe: "Night-owl crescent", config: cr("moon", "grape", "clay") },
  { id: "blaze", name: "Blaze", vibe: "All fired up", config: cr("burst", "tangerine", "clay") },
  { id: "noodle", name: "Noodle", vibe: "Goes with the flow", config: cr("noodle", "lemon", "clay") },
  { id: "jelly", name: "Jelly", vibe: "Wobbly and sweet", config: cr("bean", "bubblegum", "clay") },
  { id: "fern", name: "Fern", vibe: "Grows on you", config: cr("leaf", "forest", "clay") },
  { id: "nimbus", name: "Nimbus", vibe: "Head in the clouds", config: cr("cloud", "teal", "clay") },
  { id: "beam", name: "Beam", vibe: "Always glad to see you", config: cr("beam", "cobalt", "clay") },
  { id: "stack", name: "Stack", vibe: "Says little, ships a lot", config: cr("stack", "mint", "clay") },
  { id: "wonk", name: "Wonk", vibe: "Sees things differently", config: cr("wonk", "coral", "clay") },
  { id: "meh", name: "Meh", vibe: "Unbothered, on time", config: cr("meh", "grape", "lavender") },
  { id: "grit", name: "Grit", vibe: "Here to get it done", config: cr("grit", "cherry", "clay") },
  { id: "chomp", name: "Chomp", vibe: "Big grin, bigger plans", config: cr("chomp", "sunshine", "lavender") },
];

/** Every character the picker offers: creatures first, then people. */
export const everyAvatar: AvatarPreset[] = [...creatureLibrary, ...avatarLibrary];

/* ---------- Profile ---------- */

export const napChoices = [30, 60, 120, 300] as const;

export interface Profile {
  /** Shown in the top bar, the profile menu and the Home greeting. Empty = the account name. */
  displayName: string;
  /** One line about what you do. */
  headline: string;
  /** What you call your avatar. */
  avatarName: string;
  avatar: AvatarConfig;
  /** Reacts to typing, payments and naps when you're away. */
  living: boolean;
  /** Seconds without activity before a nap. */
  napAfter: number;
}

/** Same name → same starting character, so every account begins with its own. */
export function presetFor(name: string): AvatarPreset {
  let h = 7;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return creatureLibrary[h % creatureLibrary.length]!;
}

export function defaultProfile(name: string): Profile {
  const p = name.trim() ? presetFor(name) : creatureLibrary[0]!;
  return { displayName: "", headline: "", avatarName: p.name, avatar: { ...p.config, extras: [...p.config.extras] }, living: true, napAfter: 60 };
}

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const keyOf = <O extends object>(o: O, v: unknown, fallback: keyof O): keyof O => (typeof v === "string" && v in o ? (v as keyof O) : fallback);

const faceKeys = ["jaw", "eyeShape", "brows", "nose", "lips"] as const;
const lookKeys = ["skin", "eyes", "hair", "hairColor", "outfit", "palette", "headwear", "eyewear", "facial", "backdrop"] as const;

/**
 * Fill in anything a saved avatar is missing or no longer offers. An avatar saved before faces
 * existed takes the face of the library character it was (same hair, clothes, colours), so a
 * picked character keeps looking like that character.
 */
export function normalizeAvatar(v: Partial<AvatarConfig> | undefined, fallback: AvatarConfig = avatarLibrary[0]!.config): AvatarConfig {
  const c = v ?? {};
  const was = faceKeys.some((k) => c[k] === undefined) ? avatarLibrary.find((p) => lookKeys.every((k) => p.config[k] === c[k])) : undefined;
  const face = was?.config ?? fallback;
  // A creature stays a creature; a saved person stays a person. Nothing saved → the fallback.
  const creature = v === undefined ? fallback.creature : creatures.includes(c.creature as CreatureId) ? c.creature : undefined;
  return {
    ...(creature ? { creature } : {}),
    skin: keyOf(skins, c.skin, fallback.skin) as SkinId,
    eyes: keyOf(eyeColors, c.eyes, fallback.eyes) as EyeId,
    hair: pick(hairStyles, c.hair, fallback.hair),
    hairColor: keyOf(hairColors, c.hairColor, fallback.hairColor) as HairColorId,
    outfit: pick(outfits, c.outfit, fallback.outfit),
    palette: keyOf(palettes, c.palette, fallback.palette) as PaletteId,
    headwear: pick(headwears, c.headwear, fallback.headwear),
    headwearColor: keyOf(paints, c.headwearColor, fallback.headwearColor) as PaintId,
    eyewear: pick(eyewears, c.eyewear, fallback.eyewear),
    facial: pick(facials, c.facial, fallback.facial),
    jaw: pick(jaws, c.jaw, face.jaw),
    eyeShape: pick(eyeShapes, c.eyeShape, face.eyeShape),
    brows: pick(browStyles, c.brows, face.brows),
    nose: pick(noses, c.nose, face.nose),
    lips: pick(lipStyles, c.lips, face.lips),
    extras: Array.isArray(c.extras) ? c.extras.filter((x): x is ExtraId => extrasList.includes(x as ExtraId)) : [...fallback.extras],
    backdrop: keyOf(backdrops, c.backdrop, fallback.backdrop) as BackdropId,
  };
}

export function normalizeProfile(p: Partial<Profile>, name: string): Profile {
  const d = defaultProfile(name);
  return {
    displayName: typeof p.displayName === "string" ? p.displayName : d.displayName,
    headline: typeof p.headline === "string" ? p.headline : d.headline,
    avatarName: typeof p.avatarName === "string" && p.avatarName.trim() ? p.avatarName : d.avatarName,
    avatar: normalizeAvatar(p.avatar, d.avatar),
    living: typeof p.living === "boolean" ? p.living : d.living,
    napAfter: napChoices.includes(p.napAfter as (typeof napChoices)[number]) ? (p.napAfter as number) : d.napAfter,
  };
}

/** The library character this config matches exactly, if any. */
export function matchPreset(c: AvatarConfig): AvatarPreset | null {
  return everyAvatar.find((p) => JSON.stringify(normalizeAvatar(p.config)) === JSON.stringify(normalizeAvatar(c))) ?? null;
}

/** A random but tasteful mix (any skin, any hair, a palette and a backdrop that differ). */
export function shuffleAvatar(rand: () => number = Math.random): AvatarConfig {
  const any = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)]!;
  const headwear = rand() < 0.45 ? any(headwears.filter((h) => h !== "none")) : "none";
  return {
    skin: any(Object.keys(skins) as SkinId[]),
    eyes: any(Object.keys(eyeColors) as EyeId[]),
    hair: any(hairStyles),
    hairColor: any(Object.keys(hairColors) as HairColorId[]),
    outfit: any(outfits),
    palette: any(Object.keys(palettes) as PaletteId[]),
    headwear,
    headwearColor: any(Object.keys(paints) as PaintId[]),
    eyewear: rand() < 0.3 ? any(eyewears.filter((e) => e !== "none")) : "none",
    facial: rand() < 0.25 ? any(facials.filter((f) => f !== "none")) : "none",
    jaw: any(jaws),
    eyeShape: any(eyeShapes),
    brows: any(browStyles),
    nose: any(noses),
    lips: any(lipStyles),
    extras: extrasList.filter(() => rand() < 0.22),
    backdrop: any(Object.keys(backdrops) as BackdropId[]),
  };
}

/* ---------- Moods ---------- */

export interface MoodSignals {
  now: number;
  lastActive: number;
  typingUntil: number;
  hidden: boolean;
  pay: boolean;
  search: boolean;
  pulse: { mood: AvatarMood; until: number } | null;
  /** ms without activity before a nap */
  sleepAfter: number;
  living: boolean;
}

/** Which mood the avatar shows. Priority: pulse > sleepy > paying > typing > thinking > idle. */
export function pickMood(s: MoodSignals): AvatarMood {
  if (!s.living) return "idle";
  if (s.pulse && s.pulse.until > s.now) return s.pulse.mood;
  if (s.hidden || s.now - s.lastActive >= s.sleepAfter) return "sleepy";
  if (s.pay) return "paying";
  if (s.typingUntil > s.now) return "typing";
  if (s.search) return "thinking";
  return "idle";
}

export const moodCaption: Record<AvatarMood, string> = {
  idle: "Here with you",
  hello: "Hi there!",
  typing: "Ooh, typing…",
  thinking: "Hmm, looking…",
  paying: "Money mode",
  celebrate: "Money moved!",
  sleepy: "Napping · move to wake",
  wake: "Oh! You're back",
  sneeze: "Achoo! Bless me",
};

/** The moods you can try in the studio. */
export const moodTester: { mood: AvatarMood; label: string }[] = [
  { mood: "hello", label: "Hello" },
  { mood: "typing", label: "Typing" },
  { mood: "thinking", label: "Thinking" },
  { mood: "paying", label: "Paying" },
  { mood: "celebrate", label: "Celebrate" },
  { mood: "sleepy", label: "Sleepy" },
  { mood: "sneeze", label: "Sneeze" },
];

/* ---------- Colour helpers ---------- */

const hexToRgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; };
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
/** Mix a hex colour toward black (amt < 0) or white (amt > 0). */
export function tone(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
  return toHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
}
