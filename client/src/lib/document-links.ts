export function portalDestination(doc: unknown) {
  return typeof doc === "string" && doc.length > 0 && doc.length <= 128
    ? `/portal?sheet=documents&doc=${encodeURIComponent(doc)}`
    : "/portal";
}

export function documentShareLinks(link: string, number: string, email: string) {
  const subject = encodeURIComponent(`Document ${number}`);
  const body = encodeURIComponent(`Please open ${number} in your client portal. New devices need approval.\n\n${link}`);
  const address = /^[^\s@,;]+@[^\s@,;]+$/.test(email) ? encodeURIComponent(email).replace("%40", "@") : "";
  return { email: `mailto:${address}?subject=${subject}&body=${body}`, whatsapp: `https://wa.me/?text=${body}` };
}
