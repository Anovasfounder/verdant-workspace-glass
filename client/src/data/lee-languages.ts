/*
 * The language Lee replies in (profile menu → "Lee speaks"). "auto" = the language you write in.
 * Only Lee's chat answers change: the app's own screens stay in English.
 * `scene` is the little pixel landmark the menu shows for it (LangScene.tsx); `hello` its greeting.
 */
export const LEE_LANGS = ["auto", "en", "hinglish", "hi", "mr", "ta", "te", "bn"] as const;
export type LeeLang = (typeof LEE_LANGS)[number];
export type LangScene = "gate" | "taj" | "gateway" | "gopuram" | "charminar" | "howrah";

export const LEE_LANG: Record<LeeLang, { name: string; sub?: string; prompt: string; hello?: string; scene?: LangScene }> = {
  auto: { name: "Auto", sub: "Matches how you write", prompt: "" },
  en: { name: "English", prompt: "English" },
  hinglish: { name: "Hinglish", sub: "Hindi + English", prompt: "Hinglish (Hindi written in the Latin alphabet, mixed naturally with English words, the way people text in India)", hello: "Chalo, shuru karein!", scene: "gate" },
  hi: { name: "हिन्दी", sub: "Hindi", prompt: "Hindi, in Devanagari script", hello: "नमस्ते!", scene: "taj" },
  mr: { name: "मराठी", sub: "Marathi", prompt: "Marathi, in Devanagari script", hello: "नमस्कार!", scene: "gateway" },
  ta: { name: "தமிழ்", sub: "Tamil", prompt: "Tamil, in Tamil script", hello: "வணக்கம்!", scene: "gopuram" },
  te: { name: "తెలుగు", sub: "Telugu", prompt: "Telugu, in Telugu script", hello: "నమస్కారం!", scene: "charminar" },
  bn: { name: "বাংলা", sub: "Bengali", prompt: "Bengali, in Bengali script", hello: "নমস্কার!", scene: "howrah" },
};

export const isLeeLang = (v: unknown): v is LeeLang => typeof v === "string" && (LEE_LANGS as readonly string[]).includes(v);

/** The prompt line for Lee's reply language. */
export function langRule(lang: LeeLang | undefined): string {
  const l = lang && lang !== "auto" ? LEE_LANG[lang] : null;
  if (!l) return "- Reply in the language they write in. If they mix Hindi and English, you may too.";
  return `- Always reply in ${l.prompt}, whatever language they write in. Keep client names, project names, invoice numbers, amounts (₹) and dates exactly as they are. Action fields (messages, emails, to-dos) follow the language they ask for; if they don't say, write them in ${l.prompt} too.`;
}
