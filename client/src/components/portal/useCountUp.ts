import { reduceMotion } from "@/lib/motion-pref";
import { animate } from "framer-motion";
import { createElement, useEffect, useRef, useState } from "react";

export const inr = (n: number) => n.toLocaleString("en-IN");

/** Animated number as React state (re-renders every frame; prefer <CountUp> for display). */
export function useCountUp(to: number, duration = 1.2) {
  const [v, setV] = useState(0);
  useEffect(() => { const c = animate(0, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => setV(Math.round(x)) }); return () => c.stop(); }, [to, duration]);
  return v;
}

/**
 * Counts up to `to` by writing straight to the DOM: no React re-render per frame, so it
 * never competes with transitions. The first time it counts from 0; after that a new `to` carries on
 * from the figure on screen (₹50,000 → ₹62,000 never passes through ₹0), and a re-render with the
 * same `to` does nothing. `dimLast` renders the last digit group faded (₹4,12,<i>000</i>).
 */
export function CountUp({ to, duration = 1.2, format = inr, dimLast = false, className }: { to: number; duration?: number; format?: (n: number) => string; dimLast?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const paint = (n: number) => {
      shown.current = n;
      const s = format(n);
      if (!dimLast) { el.textContent = s; return; }
      const [a, b] = s.split(/,(?=[^,]*$)/);
      if (!b) { el.textContent = a ?? ""; return; }
      const dim = document.createElement("span");
      dim.style.opacity = ".45";
      dim.textContent = b;
      el.replaceChildren(`${a},`, dim);
    };
    if (reduceMotion() || shown.current === to) { paint(to); return; }
    const c = animate(shown.current, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => paint(Math.round(x)) });
    return () => c.stop();
  }, [to, duration, format, dimLast]);
  return createElement("span", { ref, className }, format(0));
}
