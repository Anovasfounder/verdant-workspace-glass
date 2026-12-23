import { Fragment } from "react";

const LINK = /((?:https?:\/\/|www\.)[^\s<>"“”]+[^\s<>"“”.,;:!?)\]])/gi;

/** Message text with its web addresses turned into links (http and https only). */
export function LinkText({ text }: { text: string }) {
  return <>{text.split(LINK).map((part, i) => (i % 2 === 0 ? <Fragment key={i}>{part}</Fragment>
    : <a key={i} href={/^http/i.test(part) ? part : `https://${part}`} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2 hover:opacity-80">{part}</a>))}</>;
}

/** A saved link's address, ready to open: "figma.com/x" works too. Anything that isn't a web address gives null. */
export function webAddress(url: string): string | null {
  const u = url.trim();
  try {
    const parsed = new URL(/^[a-z][a-z\d+.-]*:/i.test(u) ? u : `https://${u}`);
    return /^https?:$/.test(parsed.protocol) && parsed.hostname.includes(".") ? parsed.href : null;
  } catch { return null; }
}
