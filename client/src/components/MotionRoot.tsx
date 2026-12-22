"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { useReduceMotionSetting } from "@/lib/motion-pref";

/**
 * App-wide framer-motion settings. Follows the device's reduced-motion setting ("user"), or
 * Settings → Accessibility → Reduce motion ("always"): framer then skips transform and layout
 * animations and only fades, so every motion element follows DESIGN_SYSTEM.md §13 without its
 * own check. See src/lib/motion-pref.ts for what else the switch turns off.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  const reduce = useReduceMotionSetting();
  return <MotionConfig reducedMotion={reduce ? "always" : "user"}>{children}</MotionConfig>;
}
