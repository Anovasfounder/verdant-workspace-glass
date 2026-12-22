"use client";

import { useSyncExternalStore } from "react";
import { MOTION_BOOT_KEY } from "./theme-boot";

/**
 * Reduce motion (Settings → Accessibility, saved on this device). When it is on, or the device
 * itself asks for less motion:
 * - framer-motion skips movement (slides, springs, scale, layout) and keeps plain fades,
 * - CSS keyframe animations jump to their end, transitions keep only colour and opacity,
 * - canvas scenes, typing hops, count-ups and the theme circle stay still.
 * Only the in-app switch also silences sound effects (see chime.ts); the device setting does not.
 * <html data-motion="reduce"> is set before paint by THEME_BOOT and kept in step here.
 */
export const MOTION_KEY = MOTION_BOOT_KEY;
const QUERY = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();

/** The in-app switch alone. */
export function reduceMotionSetting() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(MOTION_KEY) === "on";
  } catch {
    return false;
  }
}

const osReduce = () => typeof window !== "undefined" && window.matchMedia(QUERY).matches;

/** In-app switch or device setting. */
export function reduceMotion() {
  return reduceMotionSetting() || osReduce();
}

function sync() {
  if (typeof document === "undefined") return;
  if (reduceMotion()) document.documentElement.dataset["motion"] = "reduce";
  else delete document.documentElement.dataset["motion"];
}

function emit() {
  sync();
  for (const fn of listeners) fn();
}

export function setReduceMotion(on: boolean) {
  try {
    window.localStorage.setItem(MOTION_KEY, on ? "on" : "off");
  } catch {
    /* Private browsing */
  }
  emit();
}

let wired = false;
function subscribe(fn: () => void) {
  if (!wired && typeof window !== "undefined") {
    wired = true;
    window.matchMedia(QUERY).addEventListener("change", emit);
    window.addEventListener("storage", (e) => { if (e.key === MOTION_KEY) emit(); });
  }
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Drop-in for framer-motion's useReducedMotion that also follows the in-app switch. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, reduceMotion, () => false);
}

/** The in-app switch, for the Settings row. */
export function useReduceMotionSetting() {
  return useSyncExternalStore(subscribe, reduceMotionSetting, () => false);
}

/** Drop-in for matchMedia("(prefers-reduced-motion: reduce)") in effects. */
export function motionQuery() {
  return {
    get matches() { return reduceMotion(); },
    addEventListener: (_: "change", fn: () => void) => { subscribe(fn); },
    removeEventListener: (_: "change", fn: () => void) => { listeners.delete(fn); },
  };
}
