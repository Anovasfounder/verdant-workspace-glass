"use client";

// The Aura style, read-only: three A4-shaped sheets like the approved PDF. 1) the cover (gradient
// ring and orbs over grid lines with + marks, PROJECT / PROPOSAL, who it's for, valid until, total);
// 2) overview, scope cards and a dated timeline; 3) the price, the payment split, terms, "Ready to
// start?" and signatures. Editing still uses the one-sheet Aura in DocPaper. Rules in data/aura.ts.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PenLine } from "lucide-react";
import { docLabel, shortDate, totals, type PDoc, type PSection } from "@/data/pipeline";
import { auraWords } from "@/data/tools";
import { daysBetween, inOrder, priceLines, SHEET_LINES, storyLines, sectionRole, spanWeeks, splitPart, timelineStep, type SplitPart } from "@/data/aura";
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

export function AuraPaper({ d, studio, logo, style, justSigned, stamp }: { d: PDoc; studio: string; logo: ReactNode; style?: CSSProperties | undefined; justSigned: boolean; stamp: ReactNode }) {
  const t = totals(d);
  const projects = projectsStore.use();
  const project = d.projectId ? projects.find((p) => p.id === d.projectId) : undefined;
  const label = docLabel(d);
  const [thin, bold] = auraWords(label, d.kind);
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
  // A short story (no timeline, a few lines) shares the price page.
  const signable = d.needsSignature && !d.signedBy && d.stage !== "void" && d.stage !== "declined";
  const termsText = d.terms.filter((x) => x.trim()).join(" · ");
  // Measured on screen: a story that would push the shared page past A4 gets its own page again.
  const paperRef = useRef<HTMLElement>(null);
  const sig = JSON.stringify([d.intro, d.sections, d.lines, d.terms, d.gstRate, d.stage, d.signedBy, d.title]);
  const [overflow, setOverflow] = useState<{ sig: string; at: number } | null>(null);
  const tooLong = overflow?.sig === sig;
  const fitsGuess = story && steps.length === 0 && storyLines(d.intro ?? "", cards)
    + priceLines({ lines: priced ? d.lines.length : 0, gst: t.gst > 0, split: parts.length, terms: termsText, cta: signable, signs: d.needsSignature }) <= SHEET_LINES;
  const merged = fitsGuess && !tooLong;
  useLayoutEffect(() => {
    if (!merged) return;
    const sheet = paperRef.current?.querySelector<HTMLElement>(".as-last");
    if (!sheet) return;
    // Measured on a hidden copy at A4 print width (794px), so the PDF decides, not the screen's width.
    // Again once Montserrat has loaded (the fallback font is narrower). The content must end above
    // the gradient bar with a little to spare.
    const check = () => {
      const box = document.createElement("div");
      box.className = "doc-paper doc-aura doc-aura-sheets";
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = "position:fixed;left:-20000px;top:0;width:794px;visibility:hidden;pointer-events:none";
      const copy = sheet.cloneNode(true) as HTMLElement;
      box.append(copy);
      document.body.append(box);
      const w = copy.offsetWidth;
      // Not the frame, the bar, or a Draft stamp (it never prints).
      const inner = [...copy.children].filter((x) => !x.classList.contains("as-frame") && !x.classList.contains("as-lastbar") && !x.querySelector(".doc-stamp-draft")) as HTMLElement[];
      const bottom = Math.max(0, ...inner.map((x) => x.offsetTop + x.offsetHeight));
      box.remove();
      if (bottom > (w * Math.SQRT2 - w * 0.14) * 0.99) setOverflow({ sig, at: w });
    };
    check();
    let live = true;
    void document.fonts?.ready.then(() => { if (live) check(); });
    return () => { live = false; };
  }, [merged, sig]);
  const pages = story && !merged ? 3 : 2;
  let n = 0;
  const first = parts[0];
  const daysValid = d.due ? daysBetween(d.created, d.due) : 0;

  const storyBlocks = story ? (
        <>
          {d.intro && <div className="as-block"><Heading n={++n} kicker="Overview" text="The goal" /><p className="as-body whitespace-pre-line">{d.intro}</p></div>}
          {cards.length > 0 && (
            <div className="as-block">
              <Heading n={++n} kicker="Scope" text="What's included" />
              <div className="as-cards">
                {cards.map((c, i) => (
                  <div key={i} className={`as-card doc-keep ${cards.length === 1 || c.items.length > 6 || (cards.length % 2 === 1 && i === cards.length - 1 && cards.length > 1) ? "as-card-wide" : ""}`}>
                    <p className="as-card-t">{c.heading}</p>
                    <ul className={c.items.length > 6 || (cards.length === 1 && c.items.length > 3) ? "as-cols" : ""}>{c.items.map((it, k) => <li key={k}><span aria-hidden className="as-dot" />{it}</li>)}</ul>
                  </div>
                ))}
              </div>
            </div>
          )}
          {steps.length > 0 && (
            <div className="as-block doc-keep">
              {weeks ? <Heading n={++n} kicker="Timeline" bold={`${weeks} ${weeks === 1 ? "week" : "weeks"}`} text="to delivery" /> : <Heading n={++n} kicker="Timeline" text={timeline[0]?.heading ?? "Timeline"} />}
              <ol className="as-steps" style={{ "--cols": steps.length <= 5 ? steps.length : 4 } as CSSProperties}>
                {steps.map((s, i) => <li key={i}><span aria-hidden className="as-node" /><p className="as-step-d">{s.date || s.label}</p>{s.date && <p className="as-soft">{s.label}</p>}</li>)}
              </ol>
            </div>
          )}
        </>
  ) : null;

  return (
    <article ref={paperRef} data-file={`${d.number} ${d.client}`} style={style} className="doc-paper doc-aura doc-aura-sheets mx-auto w-full max-w-[720px]">
      {/* 1 · cover */}
      <Sheet band className="as-cover">
        <span aria-hidden className="as-art">
          <span className="as-orb" style={{ top: "31cqw" }} /><span className="as-orb" style={{ top: "55cqw" }} /><span className="as-orb" style={{ top: "76cqw" }} />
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
          <div><p className="as-kicker">{d.kind === "invoice" || d.kind === "receipt" ? "Billed to" : "Prepared for"}</p><p className="as-fact">{d.contact}</p><p className="as-soft">{d.client}</p></div>
          {d.due && d.kind !== "receipt" ? <div><p className="as-kicker">{d.kind === "invoice" ? "Due" : "Valid until"}</p><p className="as-fact">{shortDate(d.due)} {new Date(d.due).getFullYear()}</p>{daysValid > 0 && <p className="as-soft">{daysValid} days</p>}</div> : <div />}
          {priced ? <div><p className="as-kicker">{d.kind === "receipt" ? "Paid" : "Total"}</p><p className="as-fact tabular-nums">{inr(t.total)}</p>{t.gst > 0 && <p className="as-soft">incl. GST</p>}</div> : <div />}
        </div>
        <div className="as-bar as-coverbar" />
      </Sheet>

      {/* 2 · the story */}
      {story && !merged && (
        <Sheet className="as-page">
          <PageHead left={pair} page={2} pages={pages} />
          {storyBlocks}
          <div className="as-pagefoot"><span>{label} {d.number}</span><span>Sent with Quicklee</span></div>
        </Sheet>
      )}

      {/* 3 · the price and the yes */}
      <Sheet className={`as-page as-last ${merged ? "as-compact" : ""}`}>
        <PageHead left={pair} page={pages} pages={pages} />
        {merged && storyBlocks}
        {priced && (
          <div className="as-block">
            <Heading n={++n} kicker={d.kind === "invoice" || d.kind === "receipt" ? "Amount" : "Investment"} text={d.kind === "receipt" ? "The payment" : d.kind === "invoice" ? "The amount" : "The price"} />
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
                {parts.map((p, i) => (
                  <div key={i} className="as-card doc-keep">
                    <p className="as-kicker">{p.name}</p>
                    {p.amount !== null && <p className="as-split-n tabular-nums">{inr(p.amount)}</p>}
                    <p className="as-soft">{[p.share !== null ? `${p.share}%` : "", p.due ? `due ${p.due}` : ""].filter(Boolean).join(" · ") || "\u00a0"}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {d.terms.some((x) => x.trim()) && (
          <div className="as-block">
            <p className="as-kicker"><span className="as-n">{String(++n).padStart(2, "0")}</span>Terms</p>
            <p className="as-body as-terms">{d.terms.filter((x) => x.trim()).join(" · ")}</p>
          </div>
        )}
        {signable && (
          <div className="as-cta doc-keep">
            <div><p className="as-cta-h">Ready to <b>start?</b></p><p className="as-soft">{first?.share ? `Accept online and pay the first ${first.share}%.` : "Accept online to get started."}</p></div>
            <span className="as-cta-pill">{first?.amount ? `Accept & pay ${inr(first.amount)}` : "Accept online"} →</span>
          </div>
        )}
        {d.needsSignature && (
          <div className="as-signs doc-keep">
            <div><p className="doc-script as-sig">{studio.split(" ")[0] || "Studio"}</p><p className="as-signline">{studio}</p></div>
            <div>{d.signedBy
              ? <><p className={`doc-script as-sig text-[oklch(0.35_0.1_250)] ${justSigned ? "doc-sign-on" : ""}`}>{d.signedBy.replace(" (offline)", "")}</p><p className="as-signline">{d.contact} · {d.client} · signed {d.signedAt ? shortDate(d.signedAt) : ""}</p></>
              : <><p className="as-sig doc-noprint flex items-end gap-1 !font-[inherit] text-[11px] text-[oklch(0.6_0.15_60)]"><PenLine className="h-3.5 w-3.5" />Signature needed</p><p className="as-signline">{d.contact} · {d.client}</p></>}</div>
          </div>
        )}
        {stamp}
        <div className="as-bar as-lastbar" />
      </Sheet>
    </article>
  );
}
