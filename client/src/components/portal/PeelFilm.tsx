"use client";

import { useRef, useState, type PointerEvent } from "react";
import "./peel-film.css";

/** A separate pull tab so peeling never clicks the button underneath. */
export function PeelFilm({ onPeel }: { onPeel?: () => void }) {
  const sheet = useRef<HTMLSpanElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const [removed, setRemoved] = useState(false);

  function move(event: PointerEvent) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return 0;
    // Some of the free sheet curves back on itself as the fold travels left.
    const progress = Math.min(
      1,
      Math.max(0, (start.x - event.clientX) / (start.width * 1.55)),
    );
    const lift = Math.min(1, progress * 6);
    const tilt = Math.max(-16, Math.min(16, (event.clientY - start.y) * 0.35));
    const style = sheet.current!.style;
    style.setProperty("--fold", (1 - progress) * 100 + "%");
    style.setProperty("--loose", progress * 55 + "%");
    style.setProperty("--lift", String(lift));
    style.setProperty("--tilt", (tilt - 5) * lift + "deg");
    return progress;
  }

  function release(event: PointerEvent, cancel = false) {
    if (drag.current?.id !== event.pointerId) return;
    // Leave room to release before the screen edge on left-aligned buttons.
    const { x, width } = drag.current;
    const threshold = Math.min(0.72, (x - 20) / (width * 1.55));
    const done = !cancel && move(event) >= Math.max(0.5, threshold);
    drag.current = null;
    const film = sheet.current!;
    film.dataset["phase"] = done ? "fall" : "return";
    film.removeAttribute("style");
    if (done) onPeel?.();
  }

  if (removed) return null;
  return (
    <span
      ref={sheet}
      aria-hidden="true"
      className="peel-film"
      onAnimationEnd={(event) => {
        if (
          event.target === sheet.current &&
          sheet.current.dataset["phase"] === "fall"
        )
          setRemoved(true);
      }}
    >
      <span className="peel-cover" />
      <span className="peel-flap" />
      <span
        className="peel-tab"
        title="Drag left to peel"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || drag.current) return;
          event.preventDefault();
          event.stopPropagation();
          const film = sheet.current!;
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            width: film.offsetWidth,
          };
          film.dataset["phase"] = "pull";
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={(event) => release(event)}
        onPointerCancel={(event) => release(event, true)}
        onLostPointerCapture={(event) => release(event, true)}
      />
    </span>
  );
}
