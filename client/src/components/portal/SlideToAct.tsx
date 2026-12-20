"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, ChevronRight, LoaderCircle } from "lucide-react";
import { haptic } from "./Sheet";
import "./slide-to-act.css";

type Props = {
  label: string;
  doneLabel: string;
  busyLabel?: string;
  state: "idle" | "busy" | "done";
  onComplete: () => void;
  disabled?: boolean;
};

export function SlideToAct({
  label,
  doneLabel,
  busyLabel = "Working…",
  state,
  onComplete,
  disabled,
}: Props) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number;
    start: number;
    travel: number;
    moved: boolean;
  } | null>(null);
  const [armed, setArmed] = useState(false);
  const locked = disabled || state !== "idle";
  const caption =
    state === "done"
      ? doneLabel
      : state === "busy"
        ? busyLabel
        : armed
          ? "Tap to confirm"
          : label;

  function reset() {
    drag.current = null;
    track.current?.removeAttribute("data-dragging");
    track.current?.style.removeProperty("--slide");
    setArmed(false);
  }

  useEffect(() => {
    if (locked) reset();
    if (!armed) return;
    const timer = window.setTimeout(reset, 4000);
    return () => window.clearTimeout(timer);
  }, [locked, armed]);

  function confirm() {
    if (locked) return;
    reset();
    haptic(18);
    onComplete();
  }

  function start(e: PointerEvent<HTMLButtonElement>) {
    if (locked || !e.isPrimary || e.button !== 0 || drag.current) return;
    const travel = track.current!.clientWidth - track.current!.clientHeight;
    if (travel <= 0) return;
    // Ignore repeat taps while the handle is still moving between ends.
    const bounds = track.current!.getBoundingClientRect();
    const handle = e.currentTarget.getBoundingClientRect();
    if (armed ? bounds.right - handle.right > 5 : handle.left - bounds.left > 5)
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, start: e.clientX, travel, moved: false };
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== e.pointerId || locked) return;
    const distance = e.clientX - gesture.start;
    if (Math.abs(distance) > 5) gesture.moved = true;
    if (!gesture.moved || armed) return;
    track.current!.setAttribute("data-dragging", "");
    track.current!.style.setProperty(
      "--slide",
      String(Math.min(1, Math.max(0, distance / gesture.travel))),
    );
  }

  function finish(e: PointerEvent<HTMLButtonElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== e.pointerId) return;
    drag.current = null;
    const distance = e.clientX - gesture.start;
    const bounds = track.current!.getBoundingClientRect();
    if (
      locked ||
      e.clientX > bounds.right + 32 ||
      e.clientY < bounds.top - 16 ||
      e.clientY > bounds.bottom + 16
    )
      return reset();
    if (!gesture.moved && Math.abs(distance) <= 5) {
      // A second tap at the opposite end is the non-drag pointer alternative.
      if (armed) confirm();
      else setArmed(true);
    } else if (!armed && distance >= gesture.travel * 0.9) confirm();
    else reset();
  }

  return (
    <div
      ref={track}
      className="act-slide"
      data-state={state}
      data-end={state !== "idle" || armed}
      data-disabled={disabled && state === "idle"}
    >
      <span className="act-caption" role="status">
        {caption}
      </span>
      <span className="act-lens" aria-hidden>
        <span className="act-caption">{caption}</span>
      </span>
      <button
        type="button"
        disabled={locked}
        aria-label={state === "idle" ? label : caption}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onLostPointerCapture={() => {
          if (drag.current) reset();
        }}
        onPointerCancel={reset}
        onBlur={reset}
        onKeyDown={(e) => {
          if (e.key === "Escape") reset();
        }}
        onClick={(e) => {
          if (e.detail === 0) confirm();
        }}
      >
        {state === "busy" ? (
          <LoaderCircle />
        ) : state === "done" || armed ? (
          <Check />
        ) : (
          <ChevronRight />
        )}
      </button>
    </div>
  );
}
