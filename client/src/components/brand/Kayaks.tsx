"use client";

import { motionQuery } from "@/lib/motion-pref";
import { useEffect, useRef } from "react";

function Boat({ color, start }: { color: string; start: string }) {
  return (
    <g transform={start} strokeLinejoin="round" strokeLinecap="round">
      <path
        fill="#224f9d"
        opacity=".28"
        d="M-76 7 Q-22 45 72 9 Q10 -16 -76 7"
      />
      <path
        fill={color}
        stroke="#6e513c"
        strokeWidth="1.3"
        d="M-75 0 Q-19 -34 75 0 Q-17 35 -75 0Z"
      />
      <path fill="#922e1a" opacity=".26" d="M-73 0 Q-12 32 72 0 L0 8Z" />
      <path
        fill="none"
        stroke="#fff5bd"
        strokeWidth="2"
        d="M-62 -3 Q-16 -24 60 -4"
      />
      <path
        fill="none"
        stroke="#673e27"
        opacity=".7"
        d="M-47 -7L-28 10V-10L-47 7ZM29 -10L46 7V-7L29 10Z"
      />
      <ellipse
        rx="21"
        ry="10"
        fill="#243552"
        stroke="#fff2bf"
        strokeWidth="2"
      />
      <g data-paddle="">
        <path stroke="#313453" strokeWidth="3" d="M0 -51V51" />
        <path
          fill="#ffc32e"
          stroke="#936632"
          d="M0 -41 Q-8 -54 -4 -63 Q0 -66 4 -63 Q7 -50 0 -41 M0 41 Q8 54 4 63 Q0 66 -4 63 Q-7 50 0 41"
        />
        <path
          fill="none"
          stroke="#245486"
          strokeWidth="8"
          d="M0 -20L-9 -13L-6 13L0 20"
        />
        <path stroke="#e6aa72" strokeWidth="5" d="M0 -22V-19M0 19V22" />
        <ellipse cx="-6" rx="9" ry="12" fill="#24879a" />
        <circle cx="-4" r="7" fill="#644333" />
        <circle cx="-3" cy="-1" r="6" fill="#f4cd88" />
      </g>
    </g>
  );
}

export function Kayaks() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!;
    const boats = Array.from(svg.querySelectorAll<SVGGElement>(":scope > g"));
    const paddles = boats.map((b) => b.querySelector("[data-paddle]")!);
    const rings = Array.from(
      svg.querySelectorAll("circle[data-ring]"),
      (node) => ({ node, born: -Infinity }),
    );
    const reduced = motionQuery();
    let visible = false,
      frame = 0,
      previous = 0,
      time = 0,
      index = 0,
      last = -1;
    const strokes = [-1, -1];
    function ripple(x: number, y: number, delay = 0) {
      const ring = rings[index++ % rings.length]!;
      ring.born = time + delay;
      ring.node.setAttribute("opacity", "0");
      ring.node.setAttribute("cx", String(x));
      ring.node.setAttribute("cy", String(y));
    }
    function point(event: PointerEvent) {
      if (!frame || (event.type === "pointermove" && time - last < 0.11))
        return;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const { x, y } = new DOMPoint(
        event.clientX,
        event.clientY,
      ).matrixTransform(matrix.inverse());
      if (Math.hypot(x - 500, y - 500) > 460) return;
      last = time;
      ripple(x, y);
      if (event.type === "pointerdown") ripple(x, y, 0.23);
    }
    function tick(now: number) {
      if (previous) time += Math.min((now - previous) / 1000, 0.05);
      previous = now;
      boats.forEach((boat, i) => {
        // Follow the tangent of a slow orbit. The two boats start on opposite banks.
        const phase =
          time * 0.12 + (i ? 0.8 + 0.18 * Math.sin(time * 0.09) : 3.94);
        const rx = i ? 225 : 251,
          ry = i ? 158 : 176;
        const x = 500 + rx * Math.cos(phase),
          y = 500 - ry * Math.sin(phase);
        const heading = Math.atan2(
          -ry * Math.cos(phase),
          -rx * Math.sin(phase),
        );
        const stroke = time * (i ? 2.25 : 2.5) + i;
        const swing = 0.48 * Math.sin(stroke);
        boat.setAttribute(
          "transform",
          `translate(${x} ${y}) rotate(${(heading * 180) / Math.PI})`,
        );
        paddles[i]!.setAttribute(
          "transform",
          `rotate(${(swing * 180) / Math.PI})`,
        );
        const beat = Math.floor(stroke / Math.PI);
        if (strokes[i] !== beat) {
          strokes[i] = beat;
          const blade = beat % 2 ? 58 : -58;
          ripple(
            x - blade * Math.sin(heading + swing),
            y + blade * Math.cos(heading + swing),
          );
        }
      });
      for (const ring of rings) {
        const age = (time - ring.born) / 1.65;
        if (age < 0 || !Number.isFinite(age)) continue;
        if (age >= 1) {
          ring.node.setAttribute("opacity", "0");
          ring.born = -Infinity;
          continue;
        }
        ring.node.setAttribute("r", String(4 + 63 * age));
        ring.node.setAttribute("opacity", String(0.82 * (1 - age) ** 2));
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = previous = 0;
      if (visible && !document.hidden && !reduced.matches)
        frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      sync();
    });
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
    <svg
      ref={ref}
      viewBox="0 0 1000 1000"
      className="absolute inset-0 size-full"
    >
      {Array.from({ length: 20 }, (_, i) => (
        <circle
          data-ring=""
          key={i}
          opacity="0"
          fill="none"
          stroke={i % 2 ? "#fff" : "#557ec6"}
          strokeWidth="2"
        />
      ))}
      <Boat color="#ff5919" start="translate(325 626) rotate(34)" />
      <Boat color="#ffbf04" start="translate(657 387) rotate(214)" />
    </svg>
  );
}
