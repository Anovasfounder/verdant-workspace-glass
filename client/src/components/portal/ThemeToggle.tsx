"use client";

import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { SYSTEM_THEME_PATH } from "@/lib/theme-boot";
import { followSystemTheme, useTheme } from "@/lib/theme";
import { haptic } from "./Sheet";

const spring = { type: "spring", stiffness: 520, damping: 34, mass: 0.8 } as const;
const STARS = [[13, 9, 1.6], [22, 20, 1.1], [31, 8, 1.2], [18, 26, 0.9], [8, 21, 1]] as const;

/**
 * Light / dark switch, fixed in the top-left corner of both portals.
 * A glass capsule holding a day sky or a night sky (stars come out), with a water-drop knob
 * that rolls across carrying the sun or the moon. The page switches with a circular reveal
 * that grows from the knob (lib/theme.ts). Transform/opacity only.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const system = SYSTEM_THEME_PATH.test(usePathname());
  useLayoutEffect(() => {
    return system ? followSystemTheme() : undefined;
  }, [system]);
  if (system) return null;
  const dark = theme === "dark";
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark theme"
      onClick={(e) => {
        haptic();
        const knob = e.currentTarget.querySelector("[data-knob]")?.getBoundingClientRect();
        setTheme(dark ? "light" : "dark", knob ? { x: knob.left + knob.width / 2, y: knob.top + knob.height / 2 } : undefined);
      }}
      className="theme-toggle group fixed left-3 top-3 z-[66] h-9 w-[66px] rounded-full outline-none sm:left-5 sm:top-5">
      {/* sky layers crossfade */}
      <span aria-hidden className="theme-sky-day absolute inset-0 rounded-full transition-opacity duration-500" style={{ opacity: dark ? 0 : 1 }} />
      <span aria-hidden className="theme-sky-night absolute inset-0 overflow-hidden rounded-full transition-opacity duration-500" style={{ opacity: dark ? 1 : 0 }}>
        {STARS.map(([x, y, s], i) => (
          <span key={i} className="absolute rounded-full bg-white transition-[transform,opacity] duration-500"
            style={{ left: x, top: y, width: s * 2, height: s * 2, opacity: dark ? 0.9 : 0, transform: `scale(${dark ? 1 : 0.2})`, transitionDelay: dark ? `${120 + i * 60}ms` : "0ms" }} />
        ))}
      </span>
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_2px_oklch(0_0_0/0.18),inset_0_0_0_1px_oklch(1_0_0/0.35)] dark:shadow-[inset_0_1px_3px_oklch(0_0_0/0.5),inset_0_0_0_1px_oklch(1_0_0/0.12)]" />
      {/* the water-drop knob */}
      <motion.span data-knob aria-hidden initial={false} animate={{ x: dark ? 30 : 0 }} transition={spring}
        className="theme-knob absolute left-[3px] top-[3px] grid h-[30px] w-[30px] place-items-center rounded-full">
        <motion.span initial={false} animate={{ rotate: dark ? -90 : 0, scale: dark ? 0.4 : 1, opacity: dark ? 0 : 1 }} transition={spring} className="absolute grid place-items-center">
          <Sun className="h-[15px] w-[15px] text-[oklch(0.72_0.17_65)]" strokeWidth={2.4} />
        </motion.span>
        <motion.span initial={false} animate={{ rotate: dark ? 0 : 90, scale: dark ? 1 : 0.4, opacity: dark ? 1 : 0 }} transition={spring} className="absolute grid place-items-center">
          <Moon className="h-[14px] w-[14px] fill-[oklch(0.93_0.06_95)] text-[oklch(0.88_0.08_95)]" strokeWidth={2} />
        </motion.span>
      </motion.span>
    </button>
  );
}
