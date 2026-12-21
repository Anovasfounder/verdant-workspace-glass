"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { StepLabel } from "@/lib/rewind";

/**
 * The rewind wheel: a dial seen from the side. Ticks sit around half a turn, so they bunch up
 * and fade toward both ends; the wheel turns a little with every step (typing turns it too).
 * Drag left to go back through the history, right to come forward; let go to keep that point.
 * Keyboard: ←/→ one step, Shift for ten, Home/End.
 */
const STEP = 8; // px of drag per history step
const GAP = Math.PI / 26; // angle between ticks
const COUNT = 27; // ticks on the visible half-turn (+1 to wrap)
const RADIUS = 140; // px: how far the surface moves per radian of turn

export function RewindWheel({ at, count, label, hint, onScrub, onRelease }: {
  at: number; count: number; label: StepLabel | null; hint: string;
  onScrub: (i: number) => void; onRelease: () => void;
}) {
  const drag = useRef<{ x0: number; at0: number; last: number } | null>(null);
  const [finger, setFinger] = useState<number | null>(null);
  const [turn, setTurn] = useState<number | null>(null); // px while dragging, for a smooth turn
  const max = Math.max(0, count - 1);
  const px = turn ?? at * STEP;

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !max) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    drag.current = { x0: e.clientX, at0: at, last: at };
    setFinger(e.clientX - box.left);
    setTurn(at * STEP);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const box = e.currentTarget.getBoundingClientRect();
    const p = Math.max(0, Math.min(max * STEP, d.at0 * STEP + (e.clientX - d.x0)));
    setFinger(Math.max(0, Math.min(box.width, e.clientX - box.left)));
    setTurn(p);
    const i = Math.round(p / STEP);
    if (i !== d.last) { d.last = i; onScrub(i); }
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    setFinger(null);
    setTurn(null);
    onRelease();
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.shiftKey ? 10 : 1;
    const to = e.key === "ArrowLeft" ? at - by : e.key === "ArrowRight" ? at + by : e.key === "Home" ? 0 : e.key === "End" ? max : null;
    if (to === null) return;
    e.preventDefault();
    onScrub(Math.max(0, Math.min(max, to)));
    onRelease();
  };

  // Each tick's angle on the dial: −90° (left edge) … +90° (right edge), turning with `px`.
  const spin = px / RADIUS;
  const span = COUNT * GAP;
  const ticks = Array.from({ length: COUNT }, (_, k) => {
    const a = (((k * GAP + spin) % span) + span) % span - Math.PI / 2;
    const c = Math.cos(a);
    return { x: 50 + 50 * Math.sin(a), o: Math.max(0, c) ** 1.4, s: 0.45 + 0.55 * Math.max(0, c) };
  });

  return (
    <div className="rw-wheel-wrap">
      <p className="rw-label type-footnote" aria-hidden>
        {label ? <><b>{label.main}</b><span> · {label.sub}</span></> : <span>{hint}</span>}
      </p>
      <div role="slider" tabIndex={0} aria-label="Rewind this text" aria-valuemin={0} aria-valuemax={max} aria-valuenow={at}
        aria-valuetext={label ? `${label.main}, ${label.sub}` : hint}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className="rw-wheel" data-drag={finger !== null || undefined}>
        {ticks.map((t, k) => (
          <i key={k} style={{ left: `${t.x}%`, opacity: t.o, transform: `translateX(-50%) scaleY(${t.s})` }} />
        ))}
        <span className="rw-playhead" aria-hidden />
        {finger !== null && <span className="rw-finger" style={{ left: finger }} aria-hidden />}
      </div>
    </div>
  );
}
