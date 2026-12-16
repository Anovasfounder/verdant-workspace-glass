"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useState } from "react";
import { EASE } from "./kit";

/* Three shortcuts, drawn to match the dock's reference: home, ask (Lee), the bill (the pricing page). */
const ITEMS = [
  { id: "top", label: "Home", icon: <path d="M4.5 10.2 12 4l7.5 6.2V18a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 18Z" /> },
  {
    id: "lee",
    label: "Meet Lee",
    icon: (
      <>
        <path d="M11.4 5.1a7 7 0 1 0 6 6.3M15.6 17.1l4.6 4.4" />
        <path d="M18 1.6c.45 2.35 1.45 3.35 3.8 3.8-2.35.45-3.35 1.45-3.8 3.8-.45-2.35-1.45-3.35-3.8-3.8 2.35-.45 3.35-1.45 3.8-3.8Z" fill="currentColor" strokeWidth={1} />
      </>
    ),
  },
  { id: "pricing", label: "Pricing", icon: <path d="M13.5 3H7a2.5 2.5 0 0 0-2.5 2.5v15L8.25 18 12 20.5l3.75-2.5 3.75 2.5V9Zm0 0v4.5A1.5 1.5 0 0 0 15 9h4.5" /> },
] as const;

/**
 * A clear glass pill stuck to the bottom middle of the window. The highlight follows the section
 * on screen, and the dock drops away at the very end so it never covers the footer's links.
 */
export function Dock() {
  const { scrollY } = useScroll();
  const [active, setActive] = useState<string>("top");
  const [atEnd, setAtEnd] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const middle = window.innerHeight / 2;
    const on = (id: string) => {
      const box = document.getElementById(id)?.getBoundingClientRect();
      return !!box && box.top < middle && box.bottom > middle;
    };
    setActive(y < middle ? "top" : on("lee") ? "lee" : "");
    setAtEnd(y + window.innerHeight > document.documentElement.scrollHeight - 220);
  });

  return (
    <AnimatePresence>
      {!atEnd && (
        <motion.nav aria-label="Shortcuts" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 28 }}
          transition={{ duration: 0.6, ease: EASE }} className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+22px)] z-40 flex justify-center">
          <ul className="ql-dock ql-grain pointer-events-auto flex items-center rounded-full p-1.5">
            {ITEMS.map(({ id, label, icon }) => (
              <li key={id}>
                <a href={id === "pricing" ? "/pricing" : `#${id}`} aria-label={label} aria-current={active === id ? "true" : undefined}
                  onClick={id === "top" ? (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); } : undefined}
                  className="group relative grid h-[52px] w-[68px] place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-[76px]">
                  {active === id && <motion.span layoutId="ql-dock-on" transition={{ duration: 0.5, ease: EASE }} className="absolute inset-0 rounded-full bg-white/[0.16] shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]" />}
                  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                    className="relative h-[27px] w-[27px] drop-shadow-[0_1px_4px_rgb(20_45_75/0.35)] transition-transform duration-300 group-hover:-translate-y-0.5 group-active:scale-90">{icon}</svg>
                  <span aria-hidden className="pointer-events-none absolute bottom-full mb-3.5 whitespace-nowrap rounded-full bg-[#0d1210]/85 px-3 py-1 text-[12px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span>
                </a>
              </li>
            ))}
          </ul>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
