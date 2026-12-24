import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { glassFade } from "./Pop";

/**
 * The frosted card a quick-dock tool opens in (to-do, calculator, meetings). Every panel has the
 * same fixed height as Lee's panel, so switching tools or emptying a list never resizes it:
 * the header stays put and the body scrolls (or stretches) inside. `data-genie` marks what
 * GenieHost snapshots when the panel pours into its dock icon.
 */
export function DockPanel({ title, sub, onClose, children, wide, head }: { title: string; sub: string; onClose: () => void; children: ReactNode; wide?: boolean; head?: ReactNode }) {
  return (
    <div className={`relative ${wide ? "w-[min(400px,calc(100vw-24px))]" : "w-[min(340px,calc(100vw-24px))]"}`}>
      <motion.div data-genie variants={glassFade} className="menu-glass relative flex h-[min(520px,calc(100dvh-230px))] flex-col overflow-hidden rounded-[30px] md:h-[min(520px,calc(100dvh-64px))]">
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-0 items-center gap-3">{head}<div className="min-w-0"><p className="text-[12px] text-muted-foreground">{sub}</p><h3 className="text-[17px]">{title}</h3></div></div>
          <button onClick={onClose} aria-label="Close" className="capsule grid h-8 w-8 shrink-0 place-items-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]">{children}</div>
      </motion.div>
    </div>
  );
}
