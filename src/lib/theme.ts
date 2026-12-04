import { useSyncExternalStore } from "react";

/**
 * Light / dark theme. The theme is the `dark` class on <html> (Tailwind's `dark:` variant
 * and the `.dark` block in styles.css both key off it). The choice is kept in localStorage;
 * THEME_BOOT runs in <head> before paint so a reload never flashes the wrong theme.
 */
export type Theme = "light" | "dark";
const KEY = "verdant-theme";

export const THEME_BOOT = `try{var t=localStorage.getItem("${KEY}");if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark"}}catch(e){}`;

const listeners = new Set<() => void>();
const read = (): Theme => (typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light");

function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

/**
 * Switch theme. With View Transitions the new theme is revealed by a circle that grows from
 * `origin` (the toggle); otherwise colours ease for 0.45s. Reduced motion switches instantly.
 */
export function setTheme(theme: Theme, origin?: { x: number; y: number }) {
  if (theme === read()) return;
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return apply(theme);

  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (doc.startViewTransition) {
    const x = origin?.x ?? 40, y = origin?.y ?? 40;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--theme-x", `${x}px`);
    root.style.setProperty("--theme-y", `${y}px`);
    root.style.setProperty("--theme-r", `${r}px`);
    root.classList.add("theme-vt");
    doc.startViewTransition(() => apply(theme)).finished.finally(() => root.classList.remove("theme-vt"));
    return;
  }
  root.classList.add("theme-fade");
  apply(theme);
  window.setTimeout(() => root.classList.remove("theme-fade"), 500);
}

export function useTheme(): [Theme, (t: Theme, origin?: { x: number; y: number }) => void] {
  const theme = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    read,
    () => "light" as Theme,
  );
  return [theme, setTheme];
}
