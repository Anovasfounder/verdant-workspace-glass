import { reduceMotion } from "@/lib/motion-pref";
import { useSyncExternalStore } from "react";

/**
 * Light / dark theme. The theme is the `dark` class on <html> (Tailwind's `dark:` variant
 * and the `.dark` block in styles.css both key off it). The choice is kept in localStorage;
 * THEME_BOOT runs in <head> before paint so a reload never flashes the wrong theme.
 */
export type Theme = "light" | "dark";
import { DARK_QUERY, KEY } from "./theme-boot";


const listeners = new Set<() => void>();
const read = (): Theme => (typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light");

function renderTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  listeners.forEach((l) => l());
}

function apply(theme: Theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* private mode */ }
  renderTheme(theme);
}

// Account entry follows the OS without overwriting the workspace preference.
export function followSystemTheme() {
  const media = window.matchMedia(DARK_QUERY);
  const sync = () => renderTheme(media.matches ? "dark" : "light");
  sync();
  media.addEventListener("change", sync);
  return () => {
    media.removeEventListener("change", sync);
    let saved: Theme = "dark";
    try { if (localStorage.getItem(KEY) === "light") saved = "light"; } catch { /* private mode */ }
    renderTheme(saved);
  };
}

/**
 * Run a theme change smoothly. With View Transitions the new theme is revealed by a circle that
 * grows from `origin` (the toggle); otherwise colours ease for 0.45s. Reduced motion switches
 * instantly. `change` must update the DOM synchronously.
 */
export function transitionTheme(change: () => void, origin?: { x: number; y: number }) {
  const root = document.documentElement;
  if (reduceMotion()) return change();

  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (doc.startViewTransition) {
    const x = origin?.x ?? 40, y = origin?.y ?? 40;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--theme-x", `${x}px`);
    root.style.setProperty("--theme-y", `${y}px`);
    root.style.setProperty("--theme-r", `${r}px`);
    root.classList.add("theme-vt");
    doc.startViewTransition(change).finished.finally(() => root.classList.remove("theme-vt"));
    return;
  }
  root.classList.add("theme-fade");
  change();
  window.setTimeout(() => root.classList.remove("theme-fade"), 500);
}

export function setTheme(theme: Theme, origin?: { x: number; y: number }) {
  if (theme !== read()) transitionTheme(() => apply(theme), origin);
}

export function useTheme(): [Theme, (t: Theme, origin?: { x: number; y: number }) => void] {
  const theme = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    read,
    () => "dark" as Theme,
  );
  return [theme, setTheme];
}
