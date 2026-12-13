/**
 * The logo's main colour, darkened until white text reads on it. null for a black, white or
 * grey logo, so the document style keeps its own colour. `px` is RGBA, as from getImageData.
 */
export function accentFrom(px: ArrayLike<number>): string | null {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let solid = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!;
    if (px[i + 3]! < 200) continue;
    solid++;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    if (max < 40 || d / max < 0.3) continue; // black, white, grey
    const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const key = Math.floor(hue * 2) % 12;
    const x = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    x.n++; x.r += r; x.g += g; x.b += b;
    buckets.set(key, x);
  }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  if (!top || top.n < solid * 0.04) return null;
  let rgb = [top.r / top.n, top.g / top.n, top.b / top.n];
  const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const light = ([r, g, b]: number[]) => 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  while (light(rgb) > 0.15) rgb = rgb.map((v) => v * 0.94);
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}
