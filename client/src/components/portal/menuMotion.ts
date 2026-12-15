import type { MotionProps } from "framer-motion";

// Expand from the trigger. Fade the surface itself to keep backdrop sampling live.
export const menuMotion = {
  initial: { opacity: 0, scale: 0.82, y: -10 },
  animate: { opacity: 1, scale: 1, y: 0 },
  transition: {
    duration: 0.24,
    ease: [0.18, 0.85, 0.22, 1],
    opacity: { duration: 0.09 },
  },
  exit: {
    opacity: 0, scale: 0.91, y: -8,
    transition: { duration: 0.12, ease: "easeOut" },
  },
} satisfies MotionProps;
