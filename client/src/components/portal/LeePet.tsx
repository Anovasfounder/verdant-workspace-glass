import { motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";

/** One squirrel moves between the launcher and the conversation's header. */
export function LeePet({
  mood,
  compact,
  onToggle,
  expanded,
}: {
  mood: LeeMood;
  compact?: boolean;
  onToggle?: () => void;
  expanded?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false);
  const [pat, setPat] = useState(0);
  const reduce = useReducedMotion();
  const pose = pat ? "celebrate" : hover ? "hello" : mood;
  useEffect(() => {
    if (!pat) return;
    const timer = window.setTimeout(() => setPat(0), 1200);
    return () => clearTimeout(timer);
  }, [pat]);

  // Move the pupils within their two-pixel sockets, without re-rendering the chat.
  useEffect(() => {
    const el = button.current;
    if (!el || reduce || pose !== "idle") return;
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty(
        "--lee-x",
        event.clientX < rect.left + rect.width / 2 ? "-10px" : "0px",
      );
      el.style.setProperty(
        "--lee-y",
        event.clientY < rect.top + rect.height / 2 ? "0px" : "10px",
      );
    };
    window.addEventListener("pointermove", follow);
    return () => window.removeEventListener("pointermove", follow);
  }, [pose, reduce]);

  return (
    <motion.button
      type="button"
      ref={button}
      layoutId="lee-pet"
      transition={{ type: "spring", stiffness: 280, damping: 30 }}
      data-lee-toggle={compact ? "" : undefined}
      aria-expanded={expanded}
      aria-keyshortcuts={compact ? "Alt+L" : undefined}
      aria-label={compact ? "Toggle Lee panel" : "Pet Lee"}
      title={compact ? "Ask Lee" : "Pet Lee"}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onClick={() => {
        setPat((value) => value + 1);
        onToggle?.();
      }}
      className="lee-pet relative grid h-11 w-11 shrink-0 select-none place-items-center rounded-full"
    >
      <Lee key={pat} mood={pose} size={compact ? 30 : 42} />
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
