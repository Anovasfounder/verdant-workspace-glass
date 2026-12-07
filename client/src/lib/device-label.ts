/** "Chrome on Android" from a user agent, for the freelancer's approval prompt. */
export function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\/|Opera/.test(ua) ? "Opera"
    : /Firefox\//.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "A browser";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

/** "Pune, IN" from Vercel's location headers (empty elsewhere). */
export function placeFrom(city: string | null, country: string | null): string {
  let c = "";
  try { c = city ? decodeURIComponent(city) : ""; } catch { c = ""; }
  return [c, country ?? ""].filter(Boolean).join(", ").slice(0, 80);
}
