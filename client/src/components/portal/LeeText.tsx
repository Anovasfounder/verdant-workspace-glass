"use client";

import { createContext, Fragment, useContext, useMemo } from "react";
import { Lightbulb } from "lucide-react";
import { isRich, linkify, parseLee, type Block, type Inline } from "@/lib/lee-format";

// Draws Lee's answer (src/lib/lee-format.ts): paragraphs, bold key facts, a highlight, lists, a
// small table and a tip. React elements only. `fresh` lets each block fade in once, in order.

/** Things a tap in the answer can open: client and project names, and document numbers. */
export type LeeLinks = { names: Map<string, () => void>; doc?: (number: string) => void };
const Links = createContext<LeeLinks | null>(null);

function Linked({ text }: { text: string }) {
  const links = useContext(Links);
  if (!links) return <>{text}</>;
  return (
    <>
      {linkify(text, [...links.names.keys()]).map((piece, i) => {
        const go = piece.label ? links.names.get(piece.label) : piece.doc ? links.doc && (() => links.doc!(piece.v)) : undefined;
        return go ? (
          <button key={i} type="button" onClick={go} title={`Open ${piece.v}`}
            className="lee-link rounded-[4px] underline decoration-foreground/30 decoration-dotted underline-offset-[3px] transition-colors hover:decoration-foreground focus-visible:outline-2">
            {piece.v}
          </button>
        ) : <Fragment key={i}>{piece.v}</Fragment>;
      })}
    </>
  );
}

function Line({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.t === "bold" ? (
          <strong key={i} className="font-semibold text-foreground"><Linked text={p.v} /></strong>
        ) : p.t === "mark" ? (
          <mark key={i} className="rounded-[6px] bg-primary/15 px-1 py-px font-medium text-foreground [box-decoration-break:clone]"><Linked text={p.v} /></mark>
        ) : (
          <Linked key={i} text={p.v} />
        ),
      )}
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case "p":
      return <p><Line parts={b.text} /></p>;
    case "h":
      return <p className="type-callout pt-1 font-semibold"><Line parts={b.text} /></p>;
    case "note":
      return (
        <div className="flex items-start gap-2.5 rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">
          <Lightbulb aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="type-footnote"><Line parts={b.text} /></p>
        </div>
      );
    case "ul":
      return (
        <ul className="flex flex-col gap-1.5">
          {b.items.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/35" />
              <span className="min-w-0"><Line parts={item} /></span>
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="flex flex-col gap-2">
          {b.items.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span aria-hidden className="capsule mt-px grid h-5 w-5 shrink-0 place-items-center text-[11px] font-semibold tabular-nums">{i + 1}</span>
              <span className="min-w-0"><Line parts={item} /></span>
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="-mx-1 overflow-x-auto rounded-[18px] bg-foreground/[0.04] [overflow-wrap:normal]">
          <table className="w-full border-collapse text-left text-[13px] leading-snug">
            <thead>
              <tr>
                {b.head.map((h, c) => (
                  <th key={c} scope="col" className={`whitespace-nowrap px-3 pb-1.5 pt-2.5 text-[12px] font-medium text-muted-foreground ${b.numeric[c] ? "text-right" : ""}`}>
                    <Line parts={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r} className="border-t border-[var(--hairline)]">
                  {row.map((cell, c) => (
                    <td key={c} className={`px-3 py-2 align-top ${b.numeric[c] ? "whitespace-nowrap text-right tabular-nums" : ""} ${c === 0 ? "font-medium" : ""}`}>
                      <Line parts={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function LeeText({ text, fresh, links }: { text: string; fresh?: boolean; links?: LeeLinks | null }) {
  const blocks = useMemo(() => parseLee(text), [text]);
  return (
    <Links.Provider value={links ?? null}>
    <div className="flex flex-col gap-3 text-[14px] leading-relaxed">
      {blocks.map((b, i) => (
        <div key={i} className={fresh ? "lee-phrase" : undefined} style={fresh ? { animationDelay: `${i * 70}ms` } : undefined}>
          <BlockView b={b} />
        </div>
      ))}
    </div>
    </Links.Provider>
  );
}

/**
 * True when LeeText draws the answer: it has formatting, or something to tap. A single plain
 * paragraph keeps the word-by-word reveal.
 */
export const leeRich = (text: string, links?: LeeLinks | null) =>
  isRich(parseLee(text)) || (!!links && linkify(text, [...links.names.keys()]).some((p) => p.label || (p.doc && links.doc)));
