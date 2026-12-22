import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LeeBot, type LeeBotHandle } from "./LeeBot";
import type { LeeMood } from "@/components/brand/Brand";

/** Lee in the launcher and in the conversation's header. Each stays put: no gliding between them. */
export function LeePet({
  mood,
  deep = false,
  compact,
  onToggle,
  expanded,
}: {
  mood: LeeMood;
  deep?: boolean;
  compact?: boolean;
  onToggle?: () => void;
  expanded?: boolean;
}) {
  const bot = useRef<LeeBotHandle>(null);
  const [pat, setPat] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!pat) return;
    const timer = window.setTimeout(() => setPat(0), 1200);
    return () => clearTimeout(timer);
  }, [pat]);

  return (
    <motion.button
      type="button"
      whileHover={reduce ? {} : { scale: 1.08, rotate: -5 }}
      whileTap={reduce ? {} : { scale: 0.94 }}
      data-lee-toggle={compact ? "" : undefined}
      aria-expanded={expanded}
      aria-keyshortcuts={compact ? "Alt+L" : undefined}
      aria-label={compact ? "Toggle Lee panel" : "Pet Lee"}
      title={compact ? "Ask Lee" : "Pet Lee"}
      onClick={() => {
        bot.current?.spin();
        setPat((value) => value + 1);
        onToggle?.();
      }}
      className="relative grid min-h-11 min-w-11 shrink-0 select-none place-items-center rounded-full"
    >
      <LeeBot
        ref={bot}
        mood={mood}
        deep={deep}
        size={compact || deep ? 44 : 68}
      />
      {pat > 0 && (
        <motion.span
          key={`heart-${pat}`}
          aria-hidden
          className="pointer-events-none absolute right-0 top-1 text-rose-500"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0], y: reduce ? 0 : [0, -5, -10, -12] }}
          transition={{ duration: 1 }}
        >
          <Heart size={13} fill="currentColor" />
        </motion.span>
      )}
    </motion.button>
  );
}
