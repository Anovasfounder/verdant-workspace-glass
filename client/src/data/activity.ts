// Activity feeds for the bell panels ("Latest") on both portals, plus the search index.
// The records themselves come from WorkspaceData (data/workspace.ts).
// `sheet` is the section a row opens when tapped.

export type ActivityThumb = "doc" | "signed" | "receipt" | "photos" | "chat" | "lead";
export type ActivityIcon = "upload" | "sign" | "paid" | "view" | "lead" | "message" | "revision";
export interface Activity { id: string; subject: string; verb: string; time: string; icon: ActivityIcon; thumb: ActivityThumb; sheet: string; unread?: boolean }

export type SearchKind = "client" | "lead" | "document" | "invoice" | "section";
export interface SearchItem { id: string; label: string; sub: string; kind: SearchKind; sheet: string }

/** Case-insensitive match on label and sub; every word in the query must appear. */
export function searchItems(items: SearchItem[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.slice(0, 5);
  return items.filter((i) => { const hay = `${i.label} ${i.sub}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
}
