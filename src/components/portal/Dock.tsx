import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type DockItem = { id: string; label: string; icon: ReactNode; /** tag-* tint for the tile face; plain glass when omitted */ tint?: string | undefined };

/**
 * Desktop section dock (left edge, vertical), modelled on the macOS Dock:
 * a clear glass body, squircle "app icon" tiles, magnification under the pointer,
 * a bounce when a section opens, a dot beside the open section and a name label on hover.
 * Tiles are concentric with the body (body radius = tile radius + padding).
 */
export function Dock({ items, active, onOpen, extras, label = "Sections" }: { items: DockItem[]; active: string; onOpen: (id: string) => void; extras?: DockItem[]; label?: string }) {
  const pointerY = useMotionValue(Infinity);
  const reduce = useReducedMotion();
  const base = useBaseSize(items.length + (extras?.length ?? 0));
  return (
    <motion.nav aria-label={label} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}
      onMouseMove={(e) => { if (!reduce) pointerY.set(e.clientY); }} onMouseLeave={() => pointerY.set(Infinity)}
      className="dock-glass fixed left-5 top-1/2 z-[65] hidden -translate-y-1/2 flex-col items-center gap-2 p-3 md:flex">
      {items.map((it) => <DockTile key={it.id} item={it} base={base} pointerY={pointerY} active={it.id === active} onOpen={onOpen} />)}
      {!!extras?.length && <>
        <span aria-hidden className="my-1 h-px w-3/5 shrink-0 rounded-full bg-foreground/15" />
        {extras.map((it) => <DockTile key={it.id} item={it} base={base} pointerY={pointerY} active={it.id === active} onOpen={onOpen} />)}
      </>}
    </motion.nav>
  );
}

/** Tile size shrinks on short windows so the dock always fits without scrolling. */
function useBaseSize(count: number) {
  const [h, setH] = useState(900);
  useEffect(() => { const f = () => setH(window.innerHeight); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  // body padding 24 + gaps 8 + divider 17 + 1.35× growth headroom for the hovered tile
  const fit = (h - 96 - (count - 1) * 8 - 17) / (count + 0.6);
  return Math.max(34, Math.min(48, Math.floor(fit)));
}

const RANGE = 150; // px along the dock that feel the pointer

function DockTile({ item, base, pointerY, active, onOpen }: { item: DockItem; base: number; pointerY: MotionValue<number>; active: boolean; onOpen: (id: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const dist = useTransform(pointerY, (y) => {
    const r = ref.current?.getBoundingClientRect();
    return r && Number.isFinite(y) ? y - (r.top + r.height / 2) : RANGE * 2;
  });
  const size = useSpring(useTransform(dist, [-RANGE, 0, RANGE], [base, Math.round(base * 1.35), base]), { mass: 0.1, stiffness: 170, damping: 14 });
  useEffect(() => { size.jump(base); }, [base, size]);
  const x = useMotionValue(0);
  const reduce = useReducedMotion();
  const open = () => {
    // The "launch" bounce: two hops out from the screen edge, like a macOS app opening.
    if (!active && !reduce) animate(x, [0, 14, 0, 6, 0], { duration: 0.7, times: [0, 0.25, 0.5, 0.72, 1], ease: "easeOut" });
    onOpen(item.id);
  };
  return (
    <motion.button ref={ref} type="button" onClick={open} aria-label={item.label} aria-current={active ? "page" : undefined}
      style={{ width: size, height: size, x }} whileTap={{ scale: 0.92 }}
      className={`dock-tile group relative shrink-0 outline-none ${item.tint ?? ""}`}>
      {/* The tint (fill + matching deeper glyph colour) sits on the tile; the face adds the glass gloss and depth on top. */}
      <span aria-hidden className={`dock-face absolute inset-0 ${item.tint ? "" : "dock-face-plain"}`} />
      <span className="relative grid h-full w-full place-items-center [&_img]:h-[52%] [&_img]:w-[52%] [&_svg]:h-[42%] [&_svg]:w-[42%] [&_svg]:stroke-[2.1]">{item.icon}</span>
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
