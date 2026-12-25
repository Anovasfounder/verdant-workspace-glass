"use client";

import { motionQuery } from "@/lib/motion-pref";
import { useEffect, useRef } from "react";

// The gift scene's moving parts, over /art/gift-pond(-night).webp: two paper boats, each carrying a
// wrapped parcel, drift on slow loops and leave a ripple now and then; three floating lanterns bob
// and glow in place. A pointer leaves rings on the water. Same rules as Kayaks.tsx: one rAF loop,
// no React state per frame, paused offscreen, in hidden tabs and for reduced motion (still scene).

function PaperBoat({ paper, fold, parcel, ribbon }: { paper: string; fold: string; parcel: string; ribbon: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" transform="scale(1.45)">
      <path fill="#0c2a5c" opacity=".28" d="M-74 12 Q0 44 74 12 Q0 -2 -74 12" />
      {/* a folded paper boat from above: long hull, raised middle fold */}
      <path fill={paper} stroke="#7d6c58" strokeWidth="1.3" d="M-72 0 Q-50 -26 -30 -27 L30 -27 Q50 -26 72 0 Q50 26 30 27 L-30 27 Q-50 26 -72 0Z" />
      <path fill={fold} d="M-72 0 Q-50 -26 -30 -27 L-22 0 L-30 27 Q-50 26 -72 0Z M72 0 Q50 -26 30 -27 L22 0 L30 27 Q50 26 72 0Z" opacity=".75" />
      <path fill="#fff" opacity=".55" d="M-28 -25 L28 -25 L22 -8 L-22 -8Z" />
      <path fill="none" stroke="#7d6c58" strokeWidth="1" opacity=".55" d="M-22 0 H22 M-30 -27 L-22 0 L-30 27 M30 -27 L22 0 L30 27" />
      {/* the parcel riding in the middle */}
      <g data-bob="">
        <rect x="-19" y="-19" width="38" height="38" rx="6" fill="#1b1030" opacity=".25" transform="translate(3 4)" />
        <rect x="-19" y="-19" width="38" height="38" rx="6" fill={parcel} stroke="#3b2238" strokeWidth="1.3" />
        <path fill="#fff" opacity=".22" d="M-19 -13 Q-19 -19 -13 -19 H13 Q19 -19 19 -13 V-6 H-19Z" />
        <path stroke={ribbon} strokeWidth="7" d="M0 -19V19M-19 0H19" />
        <path fill={ribbon} stroke="#8a6420" strokeWidth="1.1" d="M0 0 Q-20 -18 -12 -25 Q-3 -27 0 0Z M0 0 Q20 -18 12 -25 Q3 -27 0 0Z" />
        <circle r="4" fill={ribbon} stroke="#8a6420" strokeWidth="1.1" />
      </g>
    </g>
  );
}

/** A floating paper lantern: warm, ribbed, glowing onto the water around it. */
function Lantern({ x, y, hue, size = 1 }: { x: number; y: number; hue: string; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} data-lantern="">
      <circle r="78" fill={hue} opacity=".14" data-glow="" />
      <circle r="44" fill={hue} opacity=".22" />
      <ellipse cx="4" cy="6" rx="27" ry="24" fill="#0c2a5c" opacity=".3" />
      <circle r="27" fill={hue} stroke="#a2451f" strokeWidth="1.6" />
      <path fill="none" stroke="#a2451f" strokeWidth="1.2" opacity=".55" d="M-14 -23 Q-24 0 -14 23 M0 -27 V27 M14 -23 Q24 0 14 23" />
      <circle r="13" fill="#fff3c4" opacity=".9" />
      <circle r="6" fill="#fffbe9" />
      <rect x="-9" y="-31" width="18" height="7" rx="2" fill="#7a2e1a" />
    </g>
  );
}

export function GiftBoats() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!;
    const boats = Array.from(svg.querySelectorAll<SVGGElement>("[data-boat]"));
    const parcels = boats.map((b) => b.querySelector<SVGGElement>("[data-bob]")!);
    const lanterns = Array.from(svg.querySelectorAll<SVGGElement>("[data-lantern]"), (node) => ({ node, base: node.getAttribute("transform")!, glow: node.querySelector("[data-glow]")! }));
    const rings = Array.from(svg.querySelectorAll("circle[data-ring]"), (node) => ({ node, born: -Infinity }));
    const reduced = motionQuery();
    let visible = false, frame = 0, previous = 0, time = 0, index = 0, last = -1;
    const wakes = [-1, -1];
    function ripple(x: number, y: number, delay = 0) {
      const ring = rings[index++ % rings.length]!;
      ring.born = time + delay;
      ring.node.setAttribute("opacity", "0");
      ring.node.setAttribute("cx", String(x));
      ring.node.setAttribute("cy", String(y));
    }
    function point(event: PointerEvent) {
      if (!frame || (event.type === "pointermove" && time - last < 0.11)) return;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      if (Math.hypot(x - 500, y - 500) > 460) return;
      last = time;
      ripple(x, y);
      if (event.type === "pointerdown") ripple(x, y, 0.23);
    }
    function tick(now: number) {
      if (previous) time += Math.min((now - previous) / 1000, 0.05);
      previous = now;
      boats.forEach((boat, i) => {
        // Slow, slightly wobbling loops on opposite sides of the pond, so they never meet.
        const phase = time * (i ? 0.075 : 0.065) + (i ? 0.6 : 3.8);
        const rx = i ? 175 : 215, ry = i ? 125 : 150;
        const x = 500 + rx * Math.cos(phase), y = 500 - ry * Math.sin(phase);
        const heading = Math.atan2(-ry * Math.cos(phase), -rx * Math.sin(phase));
        const rock = 3 * Math.sin(time * 1.3 + i * 2);
        boat.setAttribute("transform", `translate(${x} ${y}) rotate(${(heading * 180) / Math.PI + rock})`);
        parcels[i]!.setAttribute("transform", `translate(0 ${1.6 * Math.sin(time * 1.9 + i)}) rotate(${-rock * 1.5})`);
        const beat = Math.floor(time / 2.4 + i * 0.5);
        if (wakes[i] !== beat) { wakes[i] = beat; ripple(x - 95 * Math.cos(heading), y - 95 * Math.sin(heading)); }
      });
      lanterns.forEach((l, i) => {
        const s = 1 + 0.03 * Math.sin(time * 0.9 + i * 2.1);
        l.node.setAttribute("transform", `${l.base} rotate(${4 * Math.sin(time * 0.5 + i)}) scale(${s})`);
        l.glow.setAttribute("opacity", String(0.12 + 0.08 * Math.sin(time * 1.4 + i * 1.7)));
      });
      for (const ring of rings) {
        const age = (time - ring.born) / 1.8;
        if (age < 0 || !Number.isFinite(age)) continue;
        if (age >= 1) { ring.node.setAttribute("opacity", "0"); ring.born = -Infinity; continue; }
        ring.node.setAttribute("r", String(4 + 58 * age));
        ring.node.setAttribute("opacity", String(0.75 * (1 - age) ** 2));
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = previous = 0;
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; sync(); });
    observer.observe(svg);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    svg.addEventListener("pointermove", point);
    svg.addEventListener("pointerdown", point);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      svg.removeEventListener("pointermove", point);
      svg.removeEventListener("pointerdown", point);
    };
  }, []);
  return (
    <svg ref={ref} viewBox="0 0 1000 1000" className="absolute inset-0 size-full">
      {Array.from({ length: 16 }, (_, i) => (
        <circle data-ring="" key={i} opacity="0" fill="none" stroke={i % 2 ? "#fff" : "#557ec6"} strokeWidth="2" />
      ))}
      <Lantern x={330} y={350} hue="#ffb347" />
      <Lantern x={700} y={560} hue="#ff8a5c" size={0.85} />
      <Lantern x={590} y={240} hue="#ffd166" size={0.75} />
      <g data-boat="" transform="translate(320 640) rotate(30)"><PaperBoat paper="#fdf8ec" fold="#e2d6bf" parcel="#e2483a" ribbon="#ffd24a" /></g>
      <g data-boat="" transform="translate(660 400) rotate(210)"><PaperBoat paper="#f7f1e6" fold="#d8ccb6" parcel="#6a5cf0" ribbon="#fff1c2" /></g>
    </svg>
  );
}
