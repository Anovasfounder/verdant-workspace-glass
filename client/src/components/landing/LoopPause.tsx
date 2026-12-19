"use client";

import { useEffect } from "react";

/*
 * Browsers keep running CSS loops (Lee's blink and tail, the scan row, the lens, the button flare)
 * in sections nobody can see, restyling them every frame while the page scrolls. This marks each
 * section `ql-off` while it is off screen, and landing.css pauses the loops inside it.
 */
export function LoopPause() {
  useEffect(() => {
    const parts = document.querySelectorAll<HTMLElement>("main.ql > section, main.ql > footer");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.classList.toggle("ql-off", !e.isIntersecting);
    }, { rootMargin: "150px 0px" });
    parts.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);
  return null;
}
