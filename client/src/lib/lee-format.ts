// Lee's answer format: a small, safe slice of markdown, read into blocks that LeeText draws
// with React elements (never HTML strings, so it fits Trusted Types). What the model is told to
// use is in the persona in src/server/lee.ts; anything else is shown as plain text.
//
//   **key fact**        bold: amounts, names, dates that matter
//   ==highlight==       the one thing to notice
//   - item / 1. item    lists
//   ### Heading         a short section title (long answers only)
//   | a | b |           a table (header row, then a |---| row, then rows)
//   > tip               a callout: one tip or warning

export type Inline = { t: "text" | "bold" | "mark"; v: string };
export type Block =
  | { kind: "p"; text: Inline[] }
  | { kind: "h"; text: Inline[] }
  | { kind: "ul" | "ol"; items: Inline[][] }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][]; numeric: boolean[] }
  | { kind: "note"; text: Inline[] };

const MAX_BLOCKS = 24;
const MAX_ROWS = 12;
const MAX_COLS = 5;

/** Splits **bold** and ==highlight== out of a line. Unclosed markers stay as typed. */
export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*\n]+?)\*\*|==([^=\n]+?)==/g;
  let at = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > at) out.push({ t: "text", v: s.slice(at, m.index) });
    out.push(m[1] !== undefined ? { t: "bold", v: m[1] } : { t: "mark", v: m[2]! });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ t: "text", v: s.slice(at) });
  return out;
}

const cells = (line: string) =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isRule = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const isRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const bullet = /^\s*[-*•]\s+(.*)$/;
const numbered = /^\s*\d{1,2}[.)]\s+(.*)$/;
/** Amounts, counts, percentages and dates right-align in a table column. */
const looksNumeric = (s: string) => /^[₹$]?\s?[\d.,]+\s?(%|k|L|lakh|cr)?$/i.test(s.replace(/\*\*/g, "").trim());

export function parseLee(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: inline(para.join(" ").replace(/\s+/g, " ").trim()) });
    para = [];
  };
  for (let i = 0; i < lines.length && blocks.length < MAX_BLOCKS; i++) {
    const line = lines[i]!;
    if (!line.trim()) { flush(); continue; }
    const head = /^\s*#{1,4}\s+(.*)$/.exec(line);
    if (head) { flush(); blocks.push({ kind: "h", text: inline(head[1]!.trim()) }); continue; }
    if (/^\s*>\s?/.test(line)) {
      flush();
      const note: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i]!)) note.push(lines[i++]!.replace(/^\s*>\s?/, "").trim());
      i--;
      blocks.push({ kind: "note", text: inline(note.join(" ").trim()) });
      continue;
    }
    if (isRow(line) && i + 1 < lines.length && isRule(lines[i + 1]!)) {
      flush();
      const head = cells(line).slice(0, MAX_COLS);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && isRow(lines[i]!); i++) if (rows.length < MAX_ROWS) rows.push(cells(lines[i]!).slice(0, head.length));
      i--;
      const numeric = head.map((_, c) => rows.length > 0 && rows.every((r) => !r[c] || looksNumeric(r[c]!)));
      blocks.push({ kind: "table", head: head.map(inline), rows: rows.map((r) => head.map((_, c) => inline(r[c] ?? ""))), numeric });
      continue;
    }
    const b = bullet.exec(line), n = b ? null : numbered.exec(line);
    if (b || n) {
      flush();
      const kind = b ? "ul" : "ol";
      const re = b ? bullet : numbered;
      const items: Inline[][] = [];
      for (; i < lines.length; i++) {
        const m = re.exec(lines[i]!);
        if (m) items.push(inline(m[1]!.trim()));
        else if (lines[i]!.trim() && /^\s{2,}\S/.test(lines[i]!) && items.length) items[items.length - 1]!.push({ t: "text", v: ` ${lines[i]!.trim()}` });
        else break;
      }
      i--;
      blocks.push({ kind, items });
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

/** True when the answer uses any formatting (so the panel draws blocks, not one plain paragraph). */
export const isRich = (blocks: Block[]) =>
  blocks.length > 1 || blocks.some((b) => b.kind !== "p" || b.text.some((x) => x.t !== "text"));

const flat = (xs: Inline[]) => xs.map((x) => x.v).join("");

/** The answer without markers: for copying, reading aloud and the conversation history. */
export function plainLee(md: string): string {
  return parseLee(md)
    .map((b) => {
      switch (b.kind) {
        case "p": case "h": case "note": return flat(b.text);
        case "ul": return b.items.map((x) => `• ${flat(x)}`).join("\n");
        case "ol": return b.items.map((x, i) => `${i + 1}. ${flat(x)}`).join("\n");
        case "table": return [b.head, ...b.rows].map((r) => r.map(flat).join(" · ")).join("\n");
      }
    })
    .join("\n");
}

/** A document number such as INV-014 or PRO-008. */
export const DOC_NUMBER = /\b[A-Z]{2,4}-\d{2,6}\b/;

export type Piece = { v: string; label?: string; doc?: boolean };

/**
 * Splits text into pieces, marking the names Lee mentions (clients, projects; whole words,
 * longest first, at least 3 letters) and document numbers, so the panel can make them taps.
 */
export function linkify(text: string, labels: string[]): Piece[] {
  const names = [...new Set(labels.map((l) => l.trim()).filter((l) => l.length >= 3))].sort((a, b) => b.length - a.length);
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const alts = [...names.map((n) => `(?<![\\p{L}\\p{N}])${escape(n)}(?![\\p{L}\\p{N}])`), DOC_NUMBER.source];
  const re = new RegExp(alts.map((a) => `(${a})`).join("|"), "gu");
  const out: Piece[] = [];
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) out.push({ v: text.slice(at, m.index) });
    const hit = m[0];
    const name = names.find((n) => n === hit);
    out.push(name ? { v: hit, label: name } : { v: hit, doc: true });
    at = m.index + hit.length;
  }
  if (at < text.length) out.push({ v: text.slice(at) });
  return out;
}
