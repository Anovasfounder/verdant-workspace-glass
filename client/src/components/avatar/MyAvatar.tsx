import { useEffect } from "react";
import { useProfile } from "@/lib/profile";
import { Avatar } from "./Avatar";
import { avatarEngine } from "./engine";

/** The signed-in workspace user's own avatar, alive (follows the app-wide mood). */
export function MyAvatar({ size = 40, poke, hover, depth, className, label }: { size?: number | string; poke?: boolean; hover?: boolean; depth?: boolean; className?: string; label?: string }) {
  const p = useProfile();
  useEffect(() => { avatarEngine.configure({ living: p.living, sleepAfter: p.napAfter * 1000 }); }, [p.living, p.napAfter]);
  return <Avatar config={p.avatar} size={size} live poke={poke} hover={hover} depth={depth} className={className} label={label} />;
}
