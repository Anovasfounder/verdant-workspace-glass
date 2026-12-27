"use client";

// The Aura style, read-only: three A4-shaped sheets like the approved PDF. 1) the cover (gradient
// ring and orbs over grid lines with + marks, PROJECT / PROPOSAL, who it's for, valid until, total);
// 2) overview, scope cards and a dated timeline; 3) the price, the payment split, terms, "Ready to
// start?" and signatures. Editing still uses the one-sheet Aura in DocPaper. Rules in data/aura.ts.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PenLine } from "lucide-react";
import { docLabel, shortDate, totals, type PDoc, type PSection } from "@/data/pipeline";
import { daysBetween, inOrder, priceLines, SHEET_LINES, storyLines, sectionRole, spanWeeks, splitPart, timelineStep, type SplitPart, auraVoice, posterWords, type PosterLook } from "@/data/aura";
import { projectsStore } from "@/lib/session";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Lines at the edges: verticals, the horizontals given, and a + where they cross. */
function Frame({ band }: { band?: boolean | undefined }) {
  return (
    <span aria-hidden className="as-frame">
      <span className="as-v as-v-l" /><span className="as-v as-v-r" />
      {(band ? ["top", "band", "bottom"] : ["top", "bottom"]).map((y) => (
        <span key={y} className={`as-h as-h-${y}`}><span className="as-plus as-plus-l" /><span className="as-plus as-plus-r" /></span>
      ))}
    </span>
  );
}

/** "THE **GOAL**": the last word bold, unless `boldFirst` ("**6 WEEKS** TO DELIVERY"). */
function Heading({ n, kicker, text, bold }: { n: number; kicker: string; text: string; bold?: string }) {
  const words = text.trim().split(/\s+/);
  return (
    <div className="as-headblock">
      <p className="as-kicker"><span className="as-n">{String(n).padStart(2, "0")}</span>{kicker}</p>
      <h3 className="as-h3">{bold ? <><b>{bold}</b> {text}</> : <>{words.length > 1 && <>{words.slice(0, -1).join(" ")} </>}<b>{words[words.length - 1]}</b></>}</h3>
    </div>
  );
}

function Sheet({ children, className = "", band, style }: { children: ReactNode; className?: string; band?: boolean; style?: CSSProperties }) {
  return <section className={`as-sheet ${className}`} style={style}><Frame band={!!band} />{children}</section>;
}

function PageHead({ left, page, pages }: { left: string; page: number; pages: number }) {
  return <div className="as-pagehead"><span>{left}</span><span className="tabular-nums">{String(page).padStart(2, "0")} / {String(pages).padStart(2, "0")}</span></div>;
}

export function AuraPaper({ d, studio, logo, style, justSigned, stamp, look = "aura" }: { d: PDoc; studio: string; logo: ReactNode; style?: CSSProperties | undefined; justSigned: boolean; stamp: ReactNode; look?: PosterLook }) {
  const poster = look !== "aura";
  const words = posterWords(d.kind, d.tool);
  const t = totals(d);
  const projects = projectsStore.use();
  const project = d.projectId ? projects.find((p) => p.id === d.projectId) : undefined;
  const label = docLabel(d);
  const v = auraVoice(d.kind, d.tool);
  const [thin, bold] = v.cover;
  const priced = d.kind === "invoice" || d.kind === "receipt" || d.lines.length > 0;
  const year = new Date(d.created).getFullYear();
  const pair = `${studio} × ${d.client}`;
  const serial = d.number.split("-").pop() ?? d.number;

  const sections = (d.sections ?? []).map((s) => ({ ...s, items: s.items.filter((x) => x.trim()) })).filter((s) => s.items.length);
  const scope = sections.filter((s) => sectionRole(s) === "scope");
  const timeline = sections.filter((s) => sectionRole(s) === "timeline");
  const payments = sections.filter((s) => sectionRole(s) === "payments");
  const parts = payments.flatMap((s) => s.items.map((x) => splitPart(x, t.total))).filter((x): x is SplitPart => !!x);
  // A payment list we can't read as amounts is shown as a scope card instead.
  const unread = parts.length ? [] : payments;
  const cards: PSection[] = [...scope, ...unread];
  const steps = inOrder(timeline.flatMap((s) => s.items.map(timelineStep)));
  const weeks = spanWeeks(steps.map((s) => s.date).filter(Boolean));

  const story = !!d.intro || cards.length > 0 || steps.length > 0;
  const signable = d.needsSignature && !d.signedBy && d.stage !== "void" && d.stage !== "declined";
  // An invoice asks to be paid instead of signed.
  const payable = d.kind === "invoice" && d.stage !== "paid" && d.stage !== "void" && t.total > 0;
  const asks = !!v.close && (signable || payable);
  const termsText = d.terms.filter((x) => x.trim()).join(" · ");
  const first = parts[0];
  const daysValid = d.due ? daysBetween(d.created, d.due) : 0;

  // Every block of the paper, in order. They are packed onto A4 sheets after measuring (below).
  let n = 0;
  const storyBlocks: [string, ReactNode][] = [];
  const priceBlocks: [string, ReactNode][] = [];
  if (d.intro) storyBlocks.push(["intro", <div key="intro" data-k="intro" className="as-block"><Heading n={++n} kicker={v.intro[0]} text={v.intro[1]} /><p className="as-body whitespace-pre-line">{d.intro}</p></div>]);
  if (cards.length && v.layout === "clauses") {
    // One block per clause, so a long agreement runs on to the next sheet between clauses.
    const num = ++n;
    cards.forEach((c, i) => {
      const clause = (
        <li className="doc-keep">
          <span className="as-clause-n">{String(i + 1).padStart(2, "0")}</span>
          <div className="min-w-0"><p className="as-card-t">{c.heading}</p>{c.items.map((it, x) => <p key={x} className="as-body">{it}</p>)}</div>
        </li>
      );
      storyBlocks.push([`clause${i}`, i === 0
        ? <div key="clause0" data-k="clause0" className="as-block"><Heading n={num} kicker={v.scope[0]} text={v.scope[1]} /><ol className="as-clauses as-clause-top">{clause}</ol></div>
        : <ol key={`clause${i}`} data-k={`clause${i}`} className="as-block as-cont as-clauses">{clause}</ol>]);
    });
  } else if (cards.length) {
    storyBlocks.push(["scope", (
      <div key="scope" data-k="scope" className="as-block">
        <Heading n={++n} kicker={v.scope[0]} text={v.scope[1]} />
        <div className="as-cards">
          {cards.map((c, i) => (
            <div key={i} className={`as-card doc-keep ${cards.length === 1 || c.items.length > 6 || (cards.length % 2 === 1 && i === cards.length - 1 && cards.length > 1) ? "as-card-wide" : ""}`}>
              <p className="as-card-t">{c.heading}</p>
              <ul className={c.items.length > 6 || (cards.length === 1 && c.items.length > 3) ? "as-cols" : ""}>{c.items.map((it, x) => <li key={x}><span aria-hidden className="as-dot" />{it}</li>)}</ul>
            </div>
          ))}
        </div>
      </div>
    )]);
  }
  if (steps.length) storyBlocks.push(["timeline", (
    <div key="timeline" data-k="timeline" className="as-block doc-keep">
      {weeks ? <Heading n={++n} kicker="Timeline" bold={`${weeks} ${weeks === 1 ? "week" : "weeks"}`} text="to delivery" /> : <Heading n={++n} kicker="Timeline" text={timeline[0]?.heading ?? "Timeline"} />}
      <ol className="as-steps" style={{ "--cols": steps.length <= 5 ? steps.length : 4 } as CSSProperties}>
        {steps.map((st, i) => <li key={i}><span aria-hidden className="as-node" /><p className="as-step-d">{st.date || st.label}</p>{st.date && <p className="as-soft">{st.label}</p>}</li>)}
      </ol>
    </div>
  )]);
  if (priced) priceBlocks.push(["price", (
    <div key="price" data-k="price" className="as-block">
      <Heading n={++n} kicker={v.price[0]} text={v.price[1]} />
      <table className="as-table">
        <tbody>
          {d.lines.map((l) => <tr key={l.id}><td>{l.label}</td><td>{inr(l.amount)}</td></tr>)}
          {t.gst > 0 && <tr className="as-muted"><td>GST {Math.round(d.gstRate * 100)}%</td><td>{inr(t.gst)}</td></tr>}
        </tbody>
      </table>
      <div className="as-total doc-keep">
        <div><p className="as-kicker">{d.kind === "receipt" ? "Paid" : "Total"}</p>{t.gst > 0 && <p className="as-total-s">Incl. GST</p>}</div>
        <p className="as-total-n tabular-nums">{inr(t.total)}</p>
      </div>
      {parts.length > 0 && (
        <div className="as-split" style={{ "--cols": parts.length === 1 ? 1 : parts.length % 3 === 0 ? 3 : 2 } as CSSProperties}>
          {parts.map((pt, i) => (
            <div key={i} className="as-card doc-keep">
              <p className="as-kicker">{pt.name}</p>
              {pt.amount !== null && <p className="as-split-n tabular-nums">{inr(pt.amount)}</p>}
              <p className="as-soft">{[pt.share !== null ? `${pt.share}%` : "", pt.due ? `due ${pt.due}` : ""].filter(Boolean).join(" · ") || "\u00a0"}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )]);
  if (termsText) priceBlocks.push(["terms", (
    <div key="terms" data-k="terms" className="as-block">
      <p className="as-kicker"><span className="as-n">{String(++n).padStart(2, "0")}</span>Terms</p>
      <p className="as-body as-terms">{termsText}</p>
    </div>
  )]);
  if (asks && v.close) priceBlocks.push(["cta", (
    <div key="cta" data-k="cta" className="as-cta doc-keep">
      <div><p className="as-cta-h">{v.close[0]} <b>{v.close[1]}</b></p><p className="as-soft">{payable ? (d.due ? `Due ${shortDate(d.due)}. Pay online from the link you were sent.` : "Pay online from the link you were sent.") : d.kind === "proposal" && first?.share ? `Accept online and pay the first ${first.share}%.` : v.close[2]}</p></div>
      <span className="as-cta-pill">{payable ? `Pay ${inr(t.total)}` : d.kind === "proposal" ? (first?.amount ? `Accept & pay ${inr(first.amount)}` : "Accept online") : "Sign online"} →</span>
    </div>
  )]);
  if (d.needsSignature) priceBlocks.push(["signs", (
    <div key="signs" data-k="signs" className="as-signs doc-keep">
      <div><p className="doc-script as-sig">{studio.split(" ")[0] || "Studio"}</p><p className="as-signline">{studio}</p></div>
      <div>{d.signedBy
        ? <><p className={`doc-script as-sig text-[oklch(0.35_0.1_250)] ${justSigned ? "doc-sign-on" : ""}`}>{d.signedBy.replace(" (offline)", "")}</p><p className="as-signline">{d.contact} · {d.client} · signed {d.signedAt ? shortDate(d.signedAt) : ""}</p></>
        : <><p className="as-sig doc-noprint flex items-end gap-1 !font-[inherit] text-[11px] text-[oklch(0.6_0.15_60)]"><PenLine className="h-3.5 w-3.5" />Signature needed</p><p className="as-signline">{d.contact} · {d.client}</p></>}</div>
    </div>
  )]);
  priceBlocks.push(["stamp", <div key="stamp" data-k="stamp">{stamp}</div>]);
  const nodes = new Map<string, ReactNode>([...storyBlocks, ...priceBlocks]);
  const storyKeys = storyBlocks.map(([k]) => k);
  const priceKeys = priceBlocks.map(([k]) => k);

  // A first guess from line counts, then measured: every block in a hidden sheet at A4 print width
  // (794px), again once Montserrat has loaded, and packed so nothing runs past the gradient bar.
  const measureRef = useRef<HTMLDivElement>(null);
  const sig = JSON.stringify([d.intro, d.sections, d.lines, d.terms, d.gstRate, d.stage, d.signedBy, d.title, d.needsSignature, d.due, d.client, d.contact, studio]);
  const [packed, setPacked] = useState<{ sig: string; sheets: string[][] } | null>(null);
  const fitsGuess = story && steps.length === 0 && storyLines(d.intro ?? "", cards)
    + priceLines({ lines: priced ? d.lines.length : 0, gst: t.gst > 0, split: parts.length, terms: termsText, cta: asks, signs: d.needsSignature }) <= SHEET_LINES;
  const guess = fitsGuess || !story ? [[...storyKeys, ...priceKeys]] : [storyKeys, priceKeys];
  const sheets = packed?.sig === sig ? packed.sheets : guess;
  useLayoutEffect(() => {
    const measure = () => {
      const [plain, tight] = [...(measureRef.current?.children ?? [])] as HTMLElement[];
      if (!plain || !tight) return;
      const w = plain.offsetWidth;
      // Not laid out yet (a hidden tab): measured again when it shows.
      if (!w) return;
      // Each block's own height and the gap above it; a block that starts a sheet loses the gap
      // when its spacing comes from the block before it (.as-block + .as-block). A Draft stamp never prints.
      const read = (sheet: HTMLElement) => {
        const els = [...sheet.querySelectorAll<HTMLElement>(":scope > [data-k]")];
        const size = new Map<string, { gap: number; tall: number; sibling: boolean }>();
        els.forEach((el, i) => {
          const prev = els[i - 1];
          const draft = !!el.querySelector(".doc-stamp-draft");
          size.set(el.dataset["k"] ?? "", {
            gap: draft || !prev ? 0 : el.offsetTop - (prev.offsetTop + prev.offsetHeight),
            tall: draft ? 0 : el.offsetHeight,
            sibling: el.classList.contains("as-block"),
          });
        });
        const cap = (w * Math.SQRT2 - w * (look === "horizon" || look === "mono" ? 0.205 : poster ? 0.18 : 0.14)) * 0.99 - (els[0]?.offsetTop ?? 0);
        const cost = (k: string, fresh: boolean) => {
          const x = size.get(k);
          return x ? x.tall + (fresh && x.sibling ? 0 : x.gap) : 0;
        };
        return { cap, cost, sum: (ks: string[], fresh = true) => ks.reduce((a, k, i) => a + cost(k, fresh && i === 0), 0) };
      };
      const all = [...storyKeys, ...priceKeys];
      const small = read(tight);
      let out: string[][];
      // Everything on one sheet, with the tighter spacing a shared sheet gets.
      if (small.sum(all) <= small.cap) out = [all];
      else {
        const { cap, sum } = read(plain);
        // The closing ask, the signatures and the stamp stay together.
        const units = (ks: string[]) => {
          const tail: string[] = ks.filter((k) => k === "cta" || k === "signs" || k === "stamp");
          return [...ks.filter((k) => !tail.includes(k)).map((k) => [k]), ...(tail.length ? [tail] : [])];
        };
        const list: { ks: string[]; used: number }[] = [];
        const add = (u: string[], fresh: boolean) => {
          const cur = list[list.length - 1];
          const more = sum(u, false);
          if (!fresh && cur && cur.used + more <= cap) { cur.ks.push(...u); cur.used += more; } else list.push({ ks: [...u], used: sum(u) });
        };
        units(storyKeys).forEach((u, i) => add(u, i === 0));
        // The price starts its own sheet after a one-sheet story; after a longer one it carries on
        // where the story ends.
        const join = list.length > 1;
        units(priceKeys).forEach((u, i) => add(u, i === 0 && !join));
        out = list.map((x) => x.ks);
      }
      if (!out.length) out = [[]];
      setPacked((old) => (old?.sig === sig && JSON.stringify(old.sheets) === JSON.stringify(out) ? old : { sig, sheets: out }));
    };
    measure();
    let live = true;
    void document.fonts?.ready.then(() => { if (live) measure(); });
    const box = measureRef.current;
    const watch = box && typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
    if (box) watch?.observe(box);
    return () => { live = false; watch?.disconnect(); };
    // storyKeys / priceKeys follow from sig.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, look]);
  const pages = 1 + sheets.length;
  const validLine = d.due && d.kind !== "receipt" ? `${d.kind === "invoice" ? "Due" : "Valid until"} ${shortDate(d.due)}` : "";
  const brand = <div className="flex min-w-0 items-center gap-2.5">{logo ?? <span className="as-logo">{(studio[0] ?? "Q").toUpperCase()}</span>}<p className="truncate text-[14px] font-semibold">{studio}</p></div>;
  const facts = (
    <div className="as-facts">
      <div><p className="as-kicker">{v.party}</p><p className="as-fact">{d.contact}</p><p className="as-soft">{d.client}</p></div>
      <div><p className="as-kicker">{project?.type ? "Project" : "Paper"}</p><p className="as-fact">{project?.type || label}</p><p className="as-soft">{d.number}</p></div>
      {priced ? <div><p className="as-kicker">{d.kind === "receipt" ? "Paid" : "Total"}</p><p className="as-fact tabular-nums">{inr(t.total)}</p>{t.gst > 0 && <p className="as-soft">incl. GST</p>}</div> : <div />}
    </div>
  );

  return (
    <article data-file={`${d.number} ${d.client}`} style={style} className={`doc-paper doc-aura doc-aura-sheets mx-auto w-full max-w-[720px] as-look-${look} ${poster ? "as-poster" : ""}`}>
      {/* 1 · cover */}
      {look === "horizon" ? (
        <Sheet className="as-cover hz-cover">
          <div className="as-coverhead">{brand}<p className="as-kicker shrink-0 tabular-nums">{label} · {serial}</p></div>
          <h2 className="hz-st"><span>{words.horizon[0]}</span><em>{words.horizon[1]}</em></h2>
          <h2 className="hz-st hz-st-b"><span>{words.horizon[2]}</span><em>{words.horizon[3]}</em></h2>
          {facts}
          <div className="hz-corners as-kicker"><p>{shortDate(d.created)} {year}{validLine && <><br />{validLine}</>}</p><p className="text-right">For {d.contact}.<br />By {studio}.</p></div>
        </Sheet>
      ) : look === "mono" ? (
        <Sheet className="as-cover mo-cover">
          <div className="as-coverhead">{brand}<p className="as-kicker shrink-0 tabular-nums">{label} · {serial}</p></div>
          <div className="mo-st"><p>{d.title}</p><p className="mo-serif">made for {d.client}</p><span aria-hidden className="mo-mark"><i /><i /><i /><i /><i /></span></div>
          {facts}
        </Sheet>
      ) : look === "kite" ? (
        <Sheet className="as-cover ki-cover">
          <div className="ki-nav"><span>{label}</span><span className="tabular-nums">{serial}</span><b>{project?.type || d.client}</b><span className="ml-auto">{logo ?? <span className="as-logo ki-logo">{(studio[0] ?? "Q").toUpperCase()}</span>}</span></div>
          <h2 className="ki-h1">{words.kite[0]}<b>{words.kite[1]}</b></h2>
          <p className="ki-tag">{d.title}{!d.title.toLowerCase().includes(d.client.toLowerCase()) && <>,<br /><b>for {d.client}.</b></>}</p>
          <div className="ki-cols">
            <div><p className="as-kicker">{v.party}</p><p>{d.contact}<br />{d.client}</p></div>
            <div><p className="as-kicker">Prepared by</p><p>{studio}<br />{shortDate(d.created)} {year}</p></div>
            <div>{priced && <><p className="as-kicker">{d.kind === "receipt" ? "Paid" : "Total"}</p><p className="tabular-nums">{inr(t.total)}{t.gst > 0 && <><br />incl. GST</>}</p></>}</div>
            <div>{validLine && <><p className="as-kicker">{d.kind === "invoice" ? "Due" : "Valid until"}</p><p>{shortDate(d.due!)} {new Date(d.due!).getFullYear()}{daysValid > 0 && <><br />{daysValid} days</>}</p></>}</div>
          </div>
        </Sheet>
      ) : (
      <Sheet band className="as-cover">
        <span aria-hidden className="as-art">
          <span className="as-orb" style={{ top: "31cqw" }} /><span className="as-orb" style={{ top: "55cqw" }} /><span className="as-orb" style={{ top: "76cqw" }} />
          <span className="as-orbit as-orbit-1"><span className="as-orbit-dot" /></span>
          <span className="as-orbit as-orbit-2"><span className="as-orbit-dot" /></span>
          <span className="as-ring" />
        </span>
        <span aria-hidden className="as-year">{year}</span>
        <div className="as-coverhead">
          <div className="flex min-w-0 items-center gap-2.5">{logo ?? <span className="as-logo">{(studio[0] ?? "Q").toUpperCase()}</span>}<p className="truncate text-[14px] font-semibold">{studio}</p></div>
          <p className="as-kicker shrink-0 tabular-nums">{label} · {serial}</p>
        </div>
        <h2 className="as-title">{thin && <span className="l">{thin}</span>}<span className="b">{bold}</span></h2>
        <div className="as-subrow">
          <span className="as-pill">{project?.type || shortDate(d.created)}</span>
          <div className="min-w-0 text-right"><p className="as-for">{d.title}</p>{!d.title.toLowerCase().includes(d.client.toLowerCase()) && <p className="as-soft">for {d.client}</p>}</div>
        </div>
        <div className="as-by"><p>Prepared by:</p><p className="as-by-name">{studio}</p></div>
        <div className="as-facts">
          <div><p className="as-kicker">{v.party}</p><p className="as-fact">{d.contact}</p><p className="as-soft">{d.client}</p></div>
          {d.due && d.kind !== "receipt" ? <div><p className="as-kicker">{d.kind === "invoice" ? "Due" : "Valid until"}</p><p className="as-fact">{shortDate(d.due)} {new Date(d.due).getFullYear()}</p>{daysValid > 0 && <p className="as-soft">{daysValid} days</p>}</div> : <div />}
          {priced ? <div><p className="as-kicker">{d.kind === "receipt" ? "Paid" : "Total"}</p><p className="as-fact tabular-nums">{inr(t.total)}</p>{t.gst > 0 && <p className="as-soft">incl. GST</p>}</div> : <div />}
        </div>
        <div className="as-bar as-coverbar" />
      </Sheet>
      )}

      {sheets.map((ks, i) => {
        const last = i === sheets.length - 1;
        const both = ks.some((k) => storyKeys.includes(k)) && ks.some((k) => priceKeys.includes(k) && k !== "stamp");
        return (
          <Sheet key={i} className={`as-page as-page-${i + 2} ${last ? "as-last" : ""} ${last && both ? "as-compact" : ""}`}>
            <PageHead left={pair} page={i + 2} pages={pages} />
            {ks.map((k) => nodes.get(k))}
            {last && !poster ? <div className="as-bar as-lastbar" /> : <div className="as-pagefoot"><span>{label} {d.number}</span><span>Sent with Quicklee</span></div>}
          </Sheet>
        );
      })}

      {/* Where the blocks are measured: never seen, never printed. */}
      <div ref={measureRef} aria-hidden className="as-measure doc-aura-sheets" style={{ position: "absolute", left: -20000, top: 0, width: 794, visibility: "hidden", pointerEvents: "none" }}>
        <Sheet className="as-page"><PageHead left={pair} page={2} pages={pages} />{[...storyBlocks, ...priceBlocks].map(([, node]) => node)}</Sheet>
        <Sheet className="as-page as-compact"><PageHead left={pair} page={2} pages={pages} />{[...storyBlocks, ...priceBlocks].map(([, node]) => node)}</Sheet>
      </div>
    </article>
  );
}
