// The studio's brand mark in the client portal (Settings → Branding).
/** The studio's logo, or its first letter on green when there isn't one. */
export function LogoMark({ logo, name, className = "" }: { logo: string | null | undefined; name: string; className?: string }) {
  // An uploaded logo (a data: URL), or a file this site serves itself (the /demo studio's).
  const safe = logo && (/^data:image\/(png|jpeg|webp);base64,/.test(logo) || /^\/[\w/.-]+\.(svg|png|webp|jpe?g)$/.test(logo)) ? logo : null;
  return safe
    ? <img src={safe} alt={`${name} logo`} className={`shrink-0 bg-white object-contain ${className}`} />
    : <span aria-hidden className={`bg-success grid shrink-0 place-items-center font-semibold text-primary-foreground ${className}`}>{(name.trim()[0] ?? "S").toUpperCase()}</span>;
}
