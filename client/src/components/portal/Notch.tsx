"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useWorkspaceData } from "@/data/workspace";
import { usePortalBase } from "@/lib/portal-base";

export function Notch() {
  // A sheet (?sheet=x) gets its own feed: "/x" on the freelancer side, "/client/x" on the client side.
  const feeds = useWorkspaceData().notch;
  const prefix = usePortalBase();
  const base = usePathname().slice(prefix.length) || "/";
  const sheet = useSearchParams().get("sheet");
  const path = sheet ? `${base === "/" ? "" : base}/${sheet}` : base;
  const feed = feeds[path] ?? feeds["/"] ?? [];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(true); // collapsed by default; the tab below opens it
  useEffect(() => { setI(0); }, [path]);
  useEffect(() => {
    if (paused || hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (!document.documentElement.classList.contains("sheet-open")) setI((n) => (n + 1) % feed.length); }, 3200);
    return () => clearInterval(t);
  }, [paused, hidden, feed.length]);
  const item = feed[i % feed.length];
  if (!item) return null;
  const spring = { type: "spring", stiffness: 360, damping: 30 } as const;
  return (
    <div className="notch-bar pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center md:pl-[100px]">
      <motion.div initial={false} animate={{ y: hidden ? "-100%" : 0 }} transition={spring} className="relative flex flex-col items-center">
        <motion.button layout onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume overview" : "Pause overview"}
          transition={spring} className="notch pointer-events-auto flex min-w-[220px] flex-col items-center px-6 pb-2.5 pt-2 text-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={path + i} initial={{ opacity: 0, y: 6, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.35 }} className="whitespace-nowrap">
              <div className="text-[10.5px] text-ink-foreground/55">{item.top}</div>
              <div className="flex items-center justify-center gap-2 text-[13px] font-medium">
                <span className="pix grid grid-cols-3 gap-[1.5px]">{Array.from({ length: 9 }, (_, k) => <span key={k} style={{ animationDelay: `${(k * 137) % 900}ms` }} />)}</span>
                {item.main}
                {paused && <span className="rounded-full bg-ink-foreground/15 px-1.5 text-[9.5px]">Paused</span>}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.button>
        {/* Toggle tab: hangs below the notch, stays visible when hidden */}
        <button onClick={() => setHidden((h) => !h)} aria-label={hidden ? "Show overview" : "Hide overview"}
          className="pointer-events-auto absolute top-full mt-1 grid h-5 w-9 place-items-center rounded-full bg-ink text-ink-foreground/80 shadow-md transition-transform hover:scale-110 active:scale-95">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={hidden ? "d" : "u"} initial={{ y: hidden ? -6 : 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: hidden ? 6 : -6, opacity: 0 }} transition={{ duration: 0.18 }}>
              {hidden ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </motion.div>
    </div>
  );
}
