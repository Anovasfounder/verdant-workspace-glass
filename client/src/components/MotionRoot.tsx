"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/**
 * App-wide framer-motion settings. `reducedMotion="user"`: when the device asks for less motion
 * (accessibility setting, many low-power modes) framer skips transform and layout animations and
 * only fades, so every motion element follows DESIGN_SYSTEM.md §13 without its own check.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
