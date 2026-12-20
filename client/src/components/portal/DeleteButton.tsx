import { playSound } from "@/lib/chime";
import type { ButtonHTMLAttributes } from "react";

/**
 * The one delete button: a small red capsule with a soft inner vignette and a bin whose lid
 * lifts on hover or focus (`.del-btn` in styles.css). Use it for every delete / remove of a
 * saved thing, both the trigger and the confirm. Chip "×" dismissals stay as they are.
 */
export function DeleteButton({ size = "sm", immediate, iconOnly, onClick, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: "xs" | "sm" | "md";
  /** Only for immediate local removals. Confirmed and async actions play on success. */
  immediate?: boolean;
  /** Bin only; needs an aria-label. */
  iconOnly?: boolean;
}) {
  return (
    <button type="button" {...props} onClick={(event) => {
      onClick?.(event);
      if (immediate && onClick && !event.defaultPrevented) playSound("delete");
    }} className={`del-btn del-${size} ${iconOnly ? "del-icon" : ""} ${className}`}>
      <Bin />
      {!iconOnly && <span className="truncate">{children ?? "Delete"}</span>}
    </button>
  );
}

function Bin() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="del-bin">
      <g className="del-lid"><path d="M4 7h16" /><path d="M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7" /></g>
      <path d="M6.2 10.5l.7 8.3c.1.7.6 1.2 1.4 1.2h7.4c.8 0 1.3-.5 1.4-1.2l.7-8.3" />
      <path d="M10.2 12.5v4M13.8 12.5v4" />
    </svg>
  );
}
