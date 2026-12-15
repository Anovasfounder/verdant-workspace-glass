import type { MotionProps } from "framer-motion";

// Expand from the trigger. Fade the surface itself to keep backdrop sampling live.
export const menuMotion = {
  initial: { opacity: 0, scale: 0.68, y: -10 },
  animate: { opacity: 1, scale: 1, y: 0 },
  transition: {
    duration: 0.32,
    ease: [0.18, 0.85, 0.22, 1],
    opacity: { duration: 0.09 },
  },
  exit: {
    opacity: 0, scale: 0.78, y: -8,
    transition: { duration: 0.18, ease: [0.4, 0, 0.8, 0.4] },
  },
} satisfies MotionProps;
