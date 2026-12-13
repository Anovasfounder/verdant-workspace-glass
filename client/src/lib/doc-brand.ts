import { useEffect, useState, useSyncExternalStore } from "react";
import { brandAction } from "@/app/actions/brand";
import { useWorkspaceData } from "@/data/workspace";
import { currentGeneration, usesServerData } from "@/lib/store";
import { accentFrom } from "@/data/accent";

// The branding printed on documents. A client's portal already carries the studio's logo;
// the studio's own screens fetch it from the workspace (Settings → Branding), once per account.

let saved: { generation: number; logo: string | null } | null = null;
let loading = -1;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const read = () => (saved && saved.generation === currentGeneration() ? saved.logo : null);
const put = (generation: number, logo: string | null) => { saved = { generation, logo }; subs.forEach((f) => f()); };

/** Settings → Branding calls this after saving, so open papers change at once. */
export const setDocLogo = (logo: string | null) => put(currentGeneration(), logo);

export function useDocBrand(): { logo: string | null; accent: string | null } {
  const portalLogo = useWorkspaceData().client.user.logo ?? null;
  const own = useSyncExternalStore(subscribe, read, () => null);
  const logo = portalLogo || own;

  useEffect(() => {
    const generation = currentGeneration();
    if (portalLogo || !usesServerData() || saved?.generation === generation || loading === generation) return;
    loading = generation;
    void brandAction().then((b) => put(generation, b?.logo ?? null), () => { loading = -1; });
  });

  const [accent, setAccent] = useState<string | null>(null);
  useEffect(() => {
    setAccent(null);
    if (!logo) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext("2d");
      if (!ctx || !alive) return;
      ctx.drawImage(img, 0, 0, 32, 32);
      setAccent(accentFrom(ctx.getImageData(0, 0, 32, 32).data));
    };
    img.src = logo;
    return () => { alive = false; };
  }, [logo]);

  return { logo, accent };
}
