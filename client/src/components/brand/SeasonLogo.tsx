"use client";
import { useSyncExternalStore } from "react";
import { logoSeason, nextLogoChange } from "@/data/season-logo";

/*
 * Lee's Christmas and New Year clothes, on the logo's own 10-unit grid. Each piece draws nothing outside
 * the days in data/season-logo.ts, and nothing on the server, so the page never depends on the date.
 */
const C = {
  red: "#E5262F",
  deep: "#B3141F",
  fur: "#F4FAF7",
  shade: "#B9D2C7",
  gold: "#FFC83D",
  amber: "#E8960C",
  violet: "#7A5CFF",
  indigo: "#4A2BD1",
  pink: "#FF4F8B",
  cream: "#FFF1B8",
  orange: "#FF8A3D",
  glass: "#0B0D12",
};

// Swap an open tab over when the days start or end. Timers can't wait longer than about 24 days.
function subscribe(changed: () => void) {
  const wait = nextLogoChange();
  if (wait > 2 ** 31 - 1) return () => {};
  const timer = setTimeout(changed, wait + 50);
  return () => clearTimeout(timer);
}
export const useLogoSeason = () =>
  useSyncExternalStore(
    subscribe,
    () => logoSeason(),
    () => null,
  );

/** Christmas: hat and scarf. New Year: party hat, bow tie and sunglasses. Sits inside the body group, so it moves with Lee. */
export function SeasonOutfit() {
  const season = useLogoSeason();
  if (season === "newyear")
    return (
      <g data-season="newyear">
        <path
          d="M10 30h40v10h-40zM20 10h20v10h-20zM20 0h10v10h-10zM30 110h10v10h-10zM80 110h10v10h-10zM30 120h20v10h-20zM70 120h20v10h-20z"
          fill={C.violet}
        />
        <path
          d="M50 30h10v10h-10zM40 10h10v10h-10zM30 0h10v10h-10zM30 130h10v10h-10zM80 130h10v10h-10z"
          fill={C.indigo}
        />
        <path
          d="M10 40h40v10h-40zM20 20h20v10h-20zM20 -20h10v10h-10zM10 -10h30v10h-30zM50 120h20v10h-20z"
          fill={C.gold}
        />
        <path d="M50 40h10v10h-10zM40 20h10v10h-10z" fill={C.amber} />
        <path d="M20 -10h10v10h-10z" fill={C.cream} />
        <path
          d="M0 70h100v10h-100zM10 80h40v10h-40zM60 80h40v10h-40zM20 90h20v10h-20zM70 90h20v10h-20z"
          fill={C.glass}
        />
        {/* fireworks in the lenses */}
        <path
          d="M20 75h5v5h-5zM25 80h5v5h-5zM70 75h5v5h-5zM75 80h5v5h-5z"
          fill={C.pink}
        />
        <path d="M30 85h5v5h-5zM80 85h5v5h-5z" fill={C.gold} />
        <path d="M30 75h5v5h-5zM80 75h5v5h-5z" fill="#FFFFFF" />
      </g>
    );
  if (season !== "christmas") return null;
  return (
    <g data-season="christmas">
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

/** Christmas: lights on the tail. New Year: the tail burns like a rocket's trail. Shares the tail's class, so it sways in step. */
export function SeasonTail({
  d,
  uid,
  filter,
}: {
  d: string;
  uid: string;
  filter: string | undefined;
}) {
  const season = useLogoSeason();
  const id = `qk-ny-${uid}`;
  if (season === "newyear")
    return (
      <g className="lee-tail" data-season="newyear" filter={filter}>
        <linearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="150"
          x2="0"
          y2="10"
        >
          <stop offset="0" stopColor="#8FDB5F" />
          <stop offset=".22" stopColor="#C9F06B" />
          <stop offset=".48" stopColor="#FFD24A" />
          <stop offset=".72" stopColor="#FF7A6B" />
          <stop offset=".92" stopColor="#FF4F9A" />
        </linearGradient>
        <path d={d} fill={`url(#${id})`} />
        <path d="M150 30h30v10h-30z" fill="#D457C4" />
        <path d="M160 40h20v10h-20z" fill="#A95CE3" />
        <path d="M170 50h10v10h-10z" fill="#8A63FF" />
      </g>
    );
  if (season !== "christmas") return null;
  return (
    <g className="lee-tail" data-season="christmas">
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

/** The burst at the tip of the tail. Only in the lockup, where there is room for it. */
export function TailBurst() {
  if (useLogoSeason() !== "newyear") return null;
  return (
    <g data-season="newyear">
      <path
        d="M200 -10h10v10h-10zM200 30h10v10h-10zM180 10h10v10h-10zM220 10h10v10h-10zM227 -15h6v6h-6zM177 -15h6v6h-6zM227 39h6v6h-6z"
        fill={C.gold}
      />
      <path
        d="M190 0h10v10h-10zM210 0h10v10h-10zM190 20h10v10h-10zM210 20h10v10h-10z"
        fill={C.pink}
      />
      <path d="M200 10h10v10h-10z" fill={C.orange} />
      <path
        d="M202 -22h6v6h-6zM202 46h6v6h-6zM234 12h6v6h-6z"
        fill={C.violet}
      />
    </g>
  );
}

/** The dot of the "i": a bauble at Christmas, a firework at New Year. */
export function SeasonDot() {
  const season = useLogoSeason();
  if (season === "newyear")
    return (
      <g data-season="newyear">
        <path d="M110 8h10v10h-10z" fill={C.orange} />
        <path
          d="M111 -6h8v9h-8zM111 23h8v5h-8zM96 9h9v8h-9zM125 9h9v8h-9zM92 -10h5v5h-5zM133 -10h5v5h-5z"
          fill={C.gold}
        />
        <path
          d="M100 -2h6v6h-6zM124 -2h6v6h-6zM100 20h6v6h-6zM124 20h6v6h-6z"
          fill={C.pink}
        />
        <path
          d="M112 -15h6v5h-6zM87 10h5v6h-5zM138 10h5v6h-5z"
          fill={C.violet}
        />
      </g>
    );
  if (season !== "christmas") return null;
  return (
    <g data-season="christmas">
      <path d="M110 10h10v10h-10z" fill={C.red} />
      <path d="M113 6h4v4h-4z" fill={C.gold} />
    </g>
  );
}
