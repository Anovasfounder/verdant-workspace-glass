import { useEffect } from "react";
import { useProfile } from "@/lib/profile";
import { useRevenueTier } from "@/lib/streak";
import { tierAmount } from "@/data/rewards";
import { Avatar } from "./Avatar";
import { avatarEngine } from "./engine";
import { Medal } from "./Rewards";

/**
 * The signed-in workspace user's own avatar, alive (follows the app-wide mood).
 * `badge` pins their revenue medal to the lower right (nothing before the first payment).
 */
export function MyAvatar({ size = 40, poke, hover, depth, className, label, badge }: { size?: number | string; poke?: boolean; hover?: boolean; depth?: boolean; className?: string; label?: string; badge?: boolean }) {
  const p = useProfile();
  const { tier } = useRevenueTier();
  useEffect(() => { avatarEngine.configure({ living: p.living, sleepAfter: p.napAfter * 1000 }); }, [p.living, p.napAfter]);
  const av = <Avatar config={p.avatar} size={size} live poke={poke} hover={hover} depth={depth} className={className} label={label} />;
  if (!badge || !tier) return av;
  // Numbers below 100 px are the top bar and menu: a crisp medal without glow or rays.
  const px = typeof size === "number" ? size * 0.46 : 96;
  return (
    <span className="relative inline-block leading-[0]">
      {av}
      <span className={`rw-pin ${typeof size === "string" ? "rw-pin-lg" : ""}`}><Medal tier={tier} size={px} still={px < 40} label={`${tier.name} badge: ${tierAmount(tier.min)}+ a month in revenue`} /></span>
    </span>
  );
}
