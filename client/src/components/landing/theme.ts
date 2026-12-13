"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { transitionTheme } from "@/lib/theme";
import { NIGHT_KEY } from "@/lib/theme-boot";

/*
 * Light / dark for the marketing pages: the `ql-night` class on <html> (the `night:` variant and
 * the night block in landing.css key off it). Light unless the visitor picks dark. The app keeps
 * its own theme (lib/theme.ts), which defaults to dark.
 */
const listeners = new Set<() => void>();
const read = () => document.documentElement.classList.contains("ql-night");
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function useNight() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function toggleNight(origin?: { x: number; y: number }) {
  const night = !read();
  transitionTheme(() => {
    document.documentElement.classList.toggle("ql-night", night);
    try {
      localStorage.setItem(NIGHT_KEY, night ? "dark" : "light");
    } catch {
      /* private mode */
    }
    // The hero's sky is drawn from React props, so they must land inside the same snapshot.
    flushSync(() => listeners.forEach((l) => l()));
  }, origin);
}
