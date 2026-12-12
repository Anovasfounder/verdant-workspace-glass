/* ---------- Card reveal (DESIGN_SYSTEM.md §13) ----------
 * The one enter animation for every card, row and list item in the portal: a soft fade with a
 * short rise and a hint of scale, like Apple's product cards. Spread it on a motion element:
 *   <motion.li layout="position" {...reveal(i)} …>
 * `i` is the item's index; the stagger is capped (12 steps) so long lists never wait on the last row.
 * The CSS twin is `.rise-in` (Widget), which uses the same keyframes, ease and timing.
 *
 * Filtered lists: put `key={filter}` on the list so switching the filter re-reveals every item the
 * same way, and never use AnimatePresence mode="popLayout" around cards (it pulls leaving items out
 * of the flow and can push the page wider). */

export const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;
export const REVEAL_STEP = 0.04;
const MAX_STAGGER = 12;

export function reveal(i = 0) {
  return {
    initial: { opacity: 0, y: 12, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: REVEAL_EASE, delay: Math.min(i, MAX_STAGGER) * REVEAL_STEP } },
    exit: { opacity: 0, scale: 0.985, transition: { duration: 0.16, ease: "easeOut" as const } },
  };
}

/* ---------- Tab swap ----------
 * The one transition for content that changes when a Segmented tab is picked: it slides in
 * left → right and leaves the same way, never up or down (matches the ink ball's slide).
 *   <AnimatePresence mode="wait"><motion.div key={tab} {...tabSwap}>…</motion.div></AnimatePresence> */
export const tabSwap = {
  initial: { opacity: 0, x: -14 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.22, ease: REVEAL_EASE } },
  exit: { opacity: 0, x: 14, transition: { duration: 0.14, ease: "easeIn" as const } },
};
