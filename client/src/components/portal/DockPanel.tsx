import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { glassFade } from "./Pop";

/** The frosted card a quick-dock tool opens in (to-do, calculator, meetings). */
export function DockPanel({ title, sub, onClose, children, wide, head }: { title: string; sub: string; onClose: () => void; children: ReactNode; wide?: boolean; head?: ReactNode }) {
  return (
    <div className={`relative ${wide ? "w-[min(400px,calc(100vw-24px))]" : "w-[min(340px,calc(100vw-24px))]"}`}>
      <motion.div variants={glassFade} className="pop-glass relative max-h-[calc(100dvh-230px)] overflow-y-auto overscroll-contain rounded-[30px] [scrollbar-width:none] md:max-h-[calc(100dvh-200px)]">
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-0 items-center gap-3">{head}<div className="min-w-0"><p className="text-[12px] text-muted-foreground">{sub}</p><h3 className="text-[17px]">{title}</h3></div></div>
          <button onClick={onClose} aria-label="Close" className="capsule grid h-8 w-8 shrink-0 place-items-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}
