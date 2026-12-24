import { PeelFilm } from "./PeelFilm";
import { BlockSkeleton } from "./Skeleton";
import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { brandAction, saveBrandAction, type Brand } from "@/app/actions/brand";
import { useSession } from "@/lib/session";
import { setDocLogo } from "@/lib/doc-brand";
import { usePlanGap } from "@/lib/plan-limits";
import { usesServerData } from "@/lib/store";
import { PlanNote } from "./PlanNote";
import { InkBtn, Label, fieldCls } from "./Forms";
import { haptic } from "./Sheet";
import { Widget } from "./Widgets";
import { LogoMark } from "@/components/brand/LogoMark";
import { DeleteButton } from "./DeleteButton";

/**
 * Settings → Branding: the name and logo clients see at the top of their portal, on the
 * link screen and on documents. Saved on the workspace (app.set_brand, owner or admin).
 */
export function Branding({ onToast }: { onToast: (m: string) => void }) {
  const session = useSession();
  const live = usesServerData();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(live);
  const [name, setName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!live) return;
    let alive = true;
    void brandAction().then((b) => {
      if (!alive) return;
      setBrand(b); setLoading(false);
      if (b) { setName(b.name || b.studio); setLogo(b.logo); }
    });
    return () => { alive = false; };
  }, [live]);

  const fallback = brand?.studio || (session?.kind === "agency" ? session.workspace : "") || "";
  const shown = name.trim() || fallback || "Your studio";
  const canEdit = live && !!brand?.canEdit;
  // Without branding in the plan, what's there can only be taken off.
  const gap = usePlanGap("brand");
  const canAdd = canEdit && !gap;
  const dirty = !!brand && (name.trim() !== (brand.name || brand.studio) || logo !== brand.logo);

  const pick = async (f: File | undefined) => {
    setError("");
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(f.type)) { setError("Use a PNG, JPG, WebP or SVG image."); return; }
    if (f.size > 8 * 1024 * 1024) { setError("That image is over 8 MB. Pick a smaller one."); return; }
    try { setLogo(await shrink(f)); } catch { setError("Couldn't read that image. Try another file."); }
  };

  const save = async () => {
    if (!canEdit || busy) return;
    setBusy(true); setError("");
    const r = await saveBrandAction({ name: name.trim(), logo });
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    haptic(14);
    setBrand(r.data); setName(r.data.name || r.data.studio); setLogo(r.data.logo);
    setDocLogo(r.data.logo);
    onToast("Branding saved · clients see it next time their portal loads");
  };

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] xl:grid-cols-12">
      <Widget i={0} className="xl:col-span-7" innerClassName="p-5">
        <div className="flex items-center gap-4">
          <GlossIcon name="wand" className="!h-14 !w-14" />
          <div className="min-w-0 flex-1">
            <p className="type-headline">Your brand</p>
            <p className="type-footnote text-muted-foreground">The name and logo your clients see in their portal.</p>
          </div>
        </div>

        {!live ? (
          <p className="type-subhead mt-6 text-muted-foreground">Branding is saved with your workspace. It's available once you're signed in to your own workspace (not the demo).</p>
        ) : loading ? (
          <div className="mt-6"><BlockSkeleton rows={2} label="Loading your branding" /></div>
        ) : !brand ? (
          <p className="type-subhead mt-6 text-muted-foreground">Couldn't load your branding. Reload the page to try again.</p>
        ) : (
          <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <Label label="Brand name" hint="Shown to clients instead of your account name">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} disabled={!canAdd} placeholder={fallback || "Studio name"} className={fieldCls} />
            </Label>
            <Label label="Logo" group hint="Square works best · PNG, JPG, WebP or SVG">
              <div className="flex items-center gap-4">
                <LogoMark logo={logo} name={shown} className="h-16 w-16 rounded-[18px] text-[22px]" />
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!canAdd} onClick={() => file.current?.click()} className="gloss-btn type-footnote flex h-9 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-50">
                    <ImagePlus className="h-4 w-4" />{logo ? "Replace logo" : "Upload logo"}
                  </button>
                  {logo && (
                    <DeleteButton immediate disabled={!canEdit} onClick={() => setLogo(null)}>Remove</DeleteButton>
                  )}
                </div>
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
              </div>
            </Label>
            {canEdit && gap && <PlanNote text={gap} />}
            {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
            {canEdit ? (!gap || dirty) && <div className="relative w-fit shrink-0 rounded-[10px]"><InkBtn type="submit" disabled={!dirty || busy}>{busy ? "Saving…" : "Save branding"}</InkBtn>{dirty && !busy && <PeelFilm />}</div>
              : <p className="type-footnote text-muted-foreground">Only the owner or an admin can change the branding.</p>}
          </form>
        )}
      </Widget>

      <Widget i={1} className="xl:col-span-5" innerClassName="p-5">
        <p className="type-headline">What clients see</p>
        <p className="type-footnote mt-1 text-muted-foreground">The top of their portal.</p>
        <div className="client-theme mt-4 rounded-[24px] bg-muted/40 p-4">
          <div className="glass glass-thin flex items-center gap-2.5 rounded-full p-1.5 pr-4">
            <LogoMark logo={logo} name={shown} className="h-8 w-8 rounded-full text-[13px]" />
            <span className="truncate text-[13px] font-semibold">{shown}</span>
          </div>
        </div>
        <p className="type-footnote mt-4 text-muted-foreground">It also appears on the portal link screen and in meeting invites.</p>
      </Widget>
    </div>
  );
}

/** Fits the image in 256×256 (keeping transparency) and returns a small WebP (PNG where WebP can't be made). */
async function shrink(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 256, h = img.naturalHeight || 256;
    const scale = Math.min(1, 256 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.92);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
