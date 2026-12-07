import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";

export type DockItem = { id: string; label: string; icon: ReactNode };

/**
 * Desktop section dock (left edge, vertical), modelled on the macOS Dock:
 * a clear glass body holding static water-drop glass tiles with plain ink icons, the open
 * section as an ink drop, a single hop when a section opens, a dot beside the open one
 * and a name label on hover. No hover magnification: the dock stays still.
 * Tiles are concentric with the body (body radius = tile radius + padding).
 */
export function Dock({ items, active, onOpen, extras, label = "Sections" }: { items: DockItem[]; active: string; onOpen: (id: string) => void; extras?: DockItem[]; label?: string }) {
  const size = useTileSize(items.length + (extras?.length ?? 0));
  return (
    <motion.nav data-tour="dock" aria-label={label} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="dock-glass fixed left-5 top-1/2 z-[65] hidden -translate-y-1/2 flex-col items-center gap-2 p-3 md:flex">
      {items.map((it) => <DockTile key={it.id} item={it} size={size} active={it.id === active} onOpen={onOpen} />)}
      {!!extras?.length && <>
        <span aria-hidden className="my-1 h-px w-3/5 shrink-0 rounded-full bg-foreground/15" />
        {extras.map((it) => <DockTile key={it.id} item={it} size={size} active={it.id === active} onOpen={onOpen} />)}
      </>}
    </motion.nav>
  );
}

/** Tile size shrinks on short windows so the dock always fits without scrolling. */
function useTileSize(count: number) {
  const [h, setH] = useState(900);
  useEffect(() => { const f = () => setH(window.innerHeight); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  // body padding 24 + gaps 8 + divider 17 + some breathing room top and bottom
  const fit = (h - 96 - (count - 1) * 8 - 17) / count;
  return Math.max(34, Math.min(48, Math.floor(fit)));
}

function DockTile({ item, size, active, onOpen }: { item: DockItem; size: number; active: boolean; onOpen: (id: string) => void }) {
  const x = useMotionValue(0);
  const reduce = useReducedMotion();
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    // A pointer click shouldn't leave a keyboard focus ring (or the label) on the tile.
    if (e.detail > 0) e.currentTarget.blur();
    // One "launch" hop out from the screen edge and back.
    if (!active && !reduce) animate(x, [0, 12, 0], { duration: 0.42, times: [0, 0.4, 1], ease: "easeOut" });
    onOpen(item.id);
  };
  return (
    <motion.button type="button" onClick={open} aria-label={item.label} aria-current={active ? "page" : undefined}
      style={{ width: size, height: size, x }}
      className="dock-tile group relative shrink-0 outline-none">
      <span aria-hidden className="dock-face absolute inset-0" />
      <span className="relative grid h-full w-full place-items-center [&_.gloss-icon]:h-[72%] [&_.gloss-icon]:w-[72%] [&>svg]:h-[40%] [&>svg]:w-[40%]">{item.icon}</span>
      <AnimatePresence>{active && (
        <motion.span key="dot" aria-hidden initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
          className="absolute -left-[9px] top-1/2 -mt-[2px] h-1 w-1 rounded-full bg-foreground/75" />
      )}</AnimatePresence>
      <span role="tooltip" className="dock-label type-footnote pointer-events-none absolute left-[calc(100%+16px)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[10px] px-2.5 py-1 font-medium opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
        {item.label}
      </span>
    </motion.button>
  );
}
