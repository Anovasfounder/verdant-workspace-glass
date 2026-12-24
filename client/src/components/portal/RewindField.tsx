"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion-pref";
import { Loader2, Maximize2, Minimize2, Sparkles } from "lucide-react";
import { rephraseActions, rephraseTones, unknownFigures, type RephraseMove, type RephraseRequest } from "@/data/doc-writer";
import { crossesVersion, record, releaseLabel, seek, startRewind, stepLabel, textAt, wordDiff, type Piece, type Rewind, type StepLabel } from "@/lib/rewind";
import { RewindWheel } from "./RewindWheel";
import "./rewind.css";
import { apiJsonHeaders } from "@/lib/api-request";

/**
 * A text box with a memory. Everything that happens to its text (each keystroke, an AI edit on a
 * selection, a change from outside such as Write with Lee) is a step on one timeline, and the
 * wheel under the box scrubs through it: back through AI edits to your own words, and on into
 * the letters as you typed them. Letting go keeps that point; typing from there drops the rest.
 *
 * Select some text for the AI popover (tone: Warmer · Formal · Simpler · Confident; then Shorter ·
 * Longer · Rewrite, which stack). New words blur in word by word, and while you type, the other
 * lines dim so the one you're on stands out.
 *
 * How: the textarea stays the real input (caret, selection, typing, a11y) with its text made
 * transparent; a mirror div with the same box and font draws the visible text over it, so lines
 * can dim, words can animate and the selection can be measured.
 */
const HINT = "Drag the wheel to rewind";
const MORPH_MS = 720;
const MIRRORED = ["boxSizing", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "fontFeatureSettings", "fontVariationSettings", "letterSpacing", "lineHeight", "textTransform", "textIndent",
  "wordSpacing", "tabSize", "textRendering", "wordBreak", "overflowWrap"] as const;
const problems: Record<number, string> = {
  401: "AI edits work once you're signed in to your own workspace.",
  403: "AI edits come back when your plan is renewed.",
  429: "Lee has hit the free limit for now. Try again later.",
  503: "AI edits aren't set up on this server yet.",
};

type Sel = { s: number; e: number };
type Morph = { pieces: Piece[]; key: number };

export function RewindField({ value, onChange, label, tool, rows = 3, maxLength, placeholder, className = "", ai = true }: {
  value: string; onChange: (v: string) => void; label: string; tool?: RephraseRequest["tool"];
  rows?: number; maxLength?: number; placeholder?: string; className?: string; ai?: boolean;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const [rw, setRw] = useState(() => startRewind(value));
  const live = useRef(rw); // the timeline as of the last change, for handlers between renders
  const commit = useCallback((next: Rewind) => { live.current = next; setRw(next); }, []);

  const [scrubbing, setScrubbing] = useState(false);
  const [note, setNote] = useState<StepLabel | null>(null);
  const [morph, setMorph] = useState<Morph | null>(null);
  const [writing, setWriting] = useState(false);
  const [focused, setFocused] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const [caret, setCaret] = useState(0);
  const [pop, setPop] = useState<{ top: number; left: number; below: boolean } | null>(null);
  const [busy, setBusy] = useState<RephraseMove | null>(null);
  const [tone, setTone] = useState<{ move: RephraseMove; s: number; e: number } | null>(null);
  const [said, setSaid] = useState("");
  const timers = useRef<Record<string, number>>({});
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const t = timers.current;
    return () => { alive.current = false; Object.values(t).forEach((id) => window.clearTimeout(id)); };
  }, []);
  const later = (name: string, ms: number, fn: () => void) => { window.clearTimeout(timers.current[name]); timers.current[name] = window.setTimeout(fn, ms); };

  const play = useCallback((from: string, to: string) => {
    if (reduce || from === to) { setMorph(null); return; }
    setMorph((m) => ({ pieces: wordDiff(from, to), key: (m?.key ?? 0) + 1 }));
    window.clearTimeout(timers.current["morph"]);
    timers.current["morph"] = window.setTimeout(() => setMorph(null), MORPH_MS);
  }, [reduce]);

  // A change from outside (Write with Lee, a project filling the form) becomes its own version.
  useEffect(() => {
    const r = live.current;
    if (value === textAt(r)) return;
    play(textAt(r), value);
    commit(record(r, value, "set", "Updated"));
  }, [value, play, commit]);

  /* ---------- keep the mirror on top of the textarea ---------- */
  const fit = useCallback(() => {
    const ta = area.current, m = mirror.current;
    if (!ta || !m) return;
    const cs = getComputedStyle(ta);
    for (const k of MIRRORED) m.style[k] = cs[k];
    const sides = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    m.style.paddingRight = `${parseFloat(cs.paddingRight) + Math.max(0, ta.offsetWidth - ta.clientWidth - sides)}px`;
    m.style.width = `${ta.offsetWidth}px`;
    m.style.height = `${ta.offsetHeight}px`;
    m.style.setProperty("--rw-scroll", `${-ta.scrollTop}px`);
  }, []);
  useLayoutEffect(() => {
    fit();
    const ta = area.current;
    if (!ta || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(ta);
    return () => ro.disconnect();
  }, [fit]);
  useLayoutEffect(fit, [rw, fit]);

  /* ---------- typing ---------- */
  const typed = (text: string) => {
    commit(record(live.current, text));
    setMorph(null); setNote(null); setSaid("");
    setWriting(true);
    later("writing", 2400, () => setWriting(false));
    onChange(text);
  };
  const readSel = () => {
    const ta = area.current;
    if (!ta) return;
    setCaret(ta.selectionEnd);
    setSel(ta.selectionEnd - ta.selectionStart >= 2 ? { s: ta.selectionStart, e: ta.selectionEnd } : null);
  };

  /* ---------- the wheel ---------- */
  const scrub = (i: number) => {
    const r = live.current;
    const next = seek(r, i);
    if (next.at === r.at) return;
    commit(next);
    setScrubbing(true); setSel(null); setSaid("");
    if (crossesVersion(r, r.at, next.at)) play(textAt(r), textAt(next));
    else setMorph(null);
    onChange(textAt(next));
  };
  const release = () => {
    setScrubbing(false);
    const done = releaseLabel(live.current);
    setNote(done);
    if (done) later("note", 2200, () => setNote(null));
  };

  /* ---------- the AI popover ---------- */
  useLayoutEffect(() => {
    const m = mirror.current, b = box.current;
    if (!sel || !m || !b || !ai || scrubbing) { setPop(null); return; }
    const marks = m.querySelectorAll<HTMLElement>("[data-sel]");
    const first = marks[0]?.getClientRects()[0], last = marks[marks.length - 1]?.getClientRects();
    const end = last?.[last.length - 1];
    if (!first || !end) { setPop(null); return; }
    const at = b.getBoundingClientRect();
    // Above the selection when the screen has room (it would cover the wheel below), else under it.
    const below = first.top < 140;
    const r = below ? end : first;
    const mid = below ? end.left + end.width / 2 : first.left + (first.width || 0) / 2;
    setPop({ top: (below ? r.bottom : r.top) - at.top, left: Math.max(150, Math.min(at.width - 150, mid - at.left)), below });
  }, [sel, rw, ai, scrubbing, focused]);

  const rephrase = async (move: RephraseMove, name: string) => {
    if (!sel || busy) return;
    const full = textAt(live.current);
    // Leave the spaces around the selection where they are.
    let { s, e } = sel;
    while (s < e && /\s/.test(full[s]!)) s++;
    while (e > s && /\s/.test(full[e - 1]!)) e--;
    const text = full.slice(s, e);
    if (!text) return;
    setBusy(move); setSaid("");
    try {
      const req: RephraseRequest = { ...(tool ? { tool } : {}), move, text, before: full.slice(Math.max(0, s - 1500), s), after: full.slice(e, e + 1500) };
      const res = await fetch("/api/tools/rephrase", { method: "POST", headers: apiJsonHeaders, body: JSON.stringify(req) });
      const body = (await res.json().catch(() => null)) as { text?: string; message?: string } | null;
      if (!alive.current) return;
      if (!res.ok || !body?.text) { setSaid((res.status === 402 && body?.message) || (problems[res.status] ?? "Lee couldn't change that just now. Try again.")); return; }
      if (textAt(live.current) !== full) { setSaid("The text changed while Lee was writing. Select it and try again."); return; }
      const next = full.slice(0, s) + body.text + full.slice(e);
      if (maxLength && next.length > maxLength) { setSaid("That would be too long for this box."); return; }
      commit(record(live.current, next, "ai", name));
      play(full, next);
      onChange(next);
      const check = unknownFigures(body.text, full);
      setSaid(check.length ? `Check ${check.join(", ")}: not in your words.` : "");
      if (rephraseTones.some((t) => t.id === move)) setTone({ move, s, e: s + body.text.length });
      else if (tone) setTone({ ...tone, s, e: s + body.text.length });
      const end = s + body.text.length;
      requestAnimationFrame(() => {
        const ta = area.current;
        if (!ta) return;
        ta.focus();
        ta.setSelectionRange(s, end);
        setSel({ s, e: end });
      });
    } catch {
      if (alive.current) setSaid("Couldn't reach Lee. Check your connection.");
    } finally {
      if (alive.current) setBusy(null);
    }
  };
  const activeTone = tone && sel && tone.s === sel.s && tone.e === sel.e ? tone.move : null;

  /* ---------- what the mirror draws ---------- */
  const text = textAt(rw);
  const draw = (): ReactNode => {
    if (morph) {
      let n = 0;
      const word = (p: Piece, k: number, kind: "add" | "del") =>
        /\S/.test(p.text)
          ? <span key={k} className={`rw-${kind}`} style={kind === "add" ? ({ "--rw-d": `${Math.min(460, 90 + n++ * 32)}ms` } as CSSProperties) : undefined}>{p.text}</span>
          : <Fragment key={k}>{p.text}</Fragment>;
      return (
        <Fragment key={morph.key}>
          <div className="rw-layer rw-old" aria-hidden>{morph.pieces.map((p, k) => p.kind === "add" ? null : p.kind === "keep" ? <Fragment key={k}>{p.text}</Fragment> : word(p, k, "del"))}{"\u200b"}</div>
          <div className="rw-layer rw-new" aria-hidden>{morph.pieces.map((p, k) => p.kind === "del" ? null : p.kind === "keep" ? <span key={k} className="rw-keep">{p.text}</span> : word(p, k, "add"))}{"\u200b"}</div>
        </Fragment>
      );
    }
    const dimOthers = focused && writing && !scrubbing;
    let off = 0;
    const lines = text.split("\n").map((line, i) => {
      const start = off, end = off + line.length;
      off = end + 1;
      const here = caret >= start && caret <= end;
      const cut = (a: number, b: number) => line.slice(Math.max(0, a - start), Math.max(0, b - start));
      const body = sel && sel.s < end && sel.e > start
        ? <>{cut(start, sel.s)}<span data-sel>{cut(Math.max(start, sel.s), Math.min(end, sel.e))}</span>{cut(sel.e, end)}</>
        : line;
      return <Fragment key={i}>{i > 0 && "\n"}<span className={dimOthers && !here && line.trim() ? "rw-dim" : undefined}>{body}</span></Fragment>;
    });
    return <div className="rw-layer" aria-hidden>{lines}{"\u200b"}</div>;
  };

  const shown = scrubbing ? stepLabel(rw) : note;

  return (
    <div ref={box} className="rw-box" data-scrub={scrubbing || undefined} data-solo={rw.steps.length < 2 || undefined}>
      <div className="relative">
        <textarea ref={area} aria-label={label} rows={rows} maxLength={maxLength} placeholder={placeholder} value={text}
          onChange={(e) => typed(e.target.value)} onSelect={readSel} onKeyUp={readSel} onMouseUp={readSel}
          onScroll={() => mirror.current?.style.setProperty("--rw-scroll", `${-(area.current?.scrollTop ?? 0)}px`)}
          onFocus={() => { setFocused(true); readSel(); }} onBlur={() => { setFocused(false); setSel(null); }}
          className={`rw-input ${className}`} />
        <div ref={mirror} className="rw-mirror" data-morph={morph ? "" : undefined}>{draw()}</div>
        {pop && focused && (
          <div role="toolbar" aria-label="Change the selected words" className="rw-pop menu-glass"
            style={{ top: pop.top, left: pop.left, transform: `translate(-50%, ${pop.below ? "10px" : "calc(-100% - 10px)"})` }}
            onMouseDown={(e) => e.preventDefault()}>
            <div className="rw-tones">
              {rephraseTones.map((t) => (
                <button key={t.id} type="button" aria-pressed={activeTone === t.id} disabled={!!busy} onClick={() => void rephrase(t.id, t.label)} className="glass-choice">
                  {busy === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t.label}
                </button>
              ))}
            </div>
            <div className="rw-acts">
              {rephraseActions.map((a) => {
                const Icon = a.id === "shorter" ? Minimize2 : a.id === "longer" ? Maximize2 : Sparkles;
                return (
                  <button key={a.id} type="button" disabled={!!busy} onClick={() => void rephrase(a.id, a.label)}>
                    {busy === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}{a.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {said && <p role="status" className="type-footnote mt-1.5 text-muted-foreground">{said}</p>}
      <div className="rw-slot">
        <div>
          <RewindWheel at={rw.at} count={rw.steps.length} label={shown} hint={HINT} onScrub={scrub} onRelease={release} />
        </div>
      </div>
    </div>
  );
}
