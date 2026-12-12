"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Phones only: a chat (Lee, a client thread, the client's Messages) takes the whole screen,
 * like a DM in Instagram. It slides in from the right, sits above everything (dock, sheets),
 * and follows the visual viewport, so when the keyboard opens the composer rides on top of it
 * and the header stays put instead of the page scrolling or zooming.
 * Rendered in a portal on <body>: the sheets animate with transforms, which would pin a
 * `position: fixed` child to the sheet instead of the screen.
 */
const PHONE = "(max-width: 767px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
export const useIsPhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);

export function FullScreenChat({ open, label, onExitComplete, children }: { open: boolean; label: string; onExitComplete?: () => void; children: ReactNode }) {
  const phone = useIsPhone();
  if (!phone) return null;
  return createPortal(
    <AnimatePresence {...(onExitComplete ? { onExitComplete } : {})}>{open && <Screen key="chat" label={label}>{children}</Screen>}</AnimatePresence>,
    document.body,
  );
}

function Screen({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const vv = window.visualViewport;
    const html = document.documentElement;
    const before = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const fit = () => {
      // A thread that was at the bottom stays at the bottom when the keyboard takes space.
      const pinned = [...el.querySelectorAll<HTMLElement>("[data-chat-scroll]")].filter((s) => s.scrollHeight - s.scrollTop - s.clientHeight < 80);
      el.style.height = `${vv ? vv.height : window.innerHeight}px`;
      el.style.top = `${vv ? vv.offsetTop : 0}px`;
      pinned.forEach((s) => { s.scrollTop = s.scrollHeight; });
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      [html.style.overflow, document.body.style.overflow] = before as [string, string];
    };
  }, []);
  return (
    <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={label} data-fullchat=""
      initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%", transition: { type: "tween", duration: 0.22, ease: [0.4, 0, 1, 1] } }}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
      className="fixed inset-x-0 top-0 z-[80] flex h-[100dvh] flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] shadow-[-20px_0_60px_-20px_oklch(0.2_0_0/0.3)] [user-select:text]">
      {children}
    </motion.div>
  );
}
