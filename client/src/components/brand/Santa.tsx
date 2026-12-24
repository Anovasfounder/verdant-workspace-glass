"use client";
import { useSyncExternalStore } from "react";
import { christmasLogo, nextLogoChange } from "@/data/christmas-logo";

/*
 * Lee's Christmas clothes, on the logo's own 10-unit grid. Each piece draws nothing outside the
 * days in data/christmas-logo.ts, and nothing on the server, so the page never depends on the date.
 */
const C = {
  red: "#E5262F",
  deep: "#B3141F",
  fur: "#F4FAF7",
  shade: "#B9D2C7",
  gold: "#FFC83D",
};

// Swap an open tab over when the days start or end. Timers can't wait longer than about 24 days.
function subscribe(changed: () => void) {
  const wait = nextLogoChange();
  if (wait === null || wait > 2 ** 31 - 1) return () => {};
  const timer = setTimeout(changed, wait + 50);
  return () => clearTimeout(timer);
}
const useChristmas = () =>
  useSyncExternalStore(
    subscribe,
    () => christmasLogo(),
    () => false,
  );

/** Hat and scarf. Sits inside the body group, so it moves with Lee. */
export function SantaHat() {
  if (!useChristmas()) return null;
  return (
    <g data-christmas="hat">
      <path d="M10 0h30v10h10v10h10v20h-50z" fill={C.red} />
      <path
        d="M30 0h10v10h-10zM40 10h10v10h-10zM50 20h10v20h-10zM40 30h10v10h-10z"
        fill={C.deep}
      />
      <path d="M-10 10h20v20h-20zM0 40h70v10h-70z" fill={C.fur} />
      <path d="M0 20h10v10h-10zM0 50h70v10h-70z" fill={C.shade} />
      <path d="M20 110h60v30h-10v-20h-50z" fill={C.red} />
      <path d="M80 110h10v10h-10z" fill={C.deep} />
      <path d="M70 140h10v10h-10z" fill={C.fur} />
    </g>
  );
}

/** Lights on the tail. Shares the tail's class, so it sways in step. */
export function TailLights() {
  if (!useChristmas()) return null;
  return (
    <g className="lee-tail" data-christmas="lights">
      <path
        d="M130 20h10v10h-10zM140 80h10v10h-10zM130 100h10v10h-10zM120 130h10v10h-10z"
        fill={C.red}
      />
      <path
        d="M160 10h10v10h-10zM120 50h10v10h-10zM150 110h10v10h-10z"
        fill={C.gold}
      />
    </g>
  );
}

/** The dot of the "i" becomes a bauble. */
export function Bauble() {
  if (!useChristmas()) return null;
  return (
    <g data-christmas="bauble">
      <path d="M110 10h10v10h-10z" fill={C.red} />
      <path d="M113 6h4v4h-4z" fill={C.gold} />
    </g>
  );
}
