import { AnimatePresence, motion } from "framer-motion";
import { Dices, Undo2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  avatarLibrary, backdrops, browLabels, browStyles, eyeColors, eyeShapeLabels, eyeShapes, jawLabels, jaws, lipLabels, lipStyles, noseLabels, noses, eyewearLabels, eyewears, extraLabels, extrasList, facialLabels, facials, hairColors, hairLabels, hairStyles,
  headwearLabels, headwears, matchPreset, moodCaption, moodTester, napChoices, outfitLabels, outfits, paints, palettes, shuffleAvatar, skins,
  type AvatarConfig, type AvatarMood, type ExtraId,
} from "@/data/avatars";
import { Avatar } from "@/components/avatar/Avatar";
import { MyAvatar } from "@/components/avatar/MyAvatar";
import { avatarEngine, useEngineMood } from "@/components/avatar/engine";
import { updateProfile, useProfile } from "@/lib/profile";
import { useSession } from "@/lib/session";
import { Chips, GhostBtn, Label, ToggleRow, fieldCls } from "./Forms";
import { haptic } from "./Sheet";
import { SectionHead, Segmented, Widget } from "./Widgets";
import { ProfileRewards } from "./ProfileRewards";

/**
 * My profile (opened from the profile menu). The workspace user's living avatar: a big stage
 * that reacts (poke it, try each mood), the 15-character library, "Make it yours" options with
 * live previews, and names + behaviour. Saves as you go. Clients never see this.
 * Spec: .claude/skills/avatars/SKILL.md.
 */

type Tab = "face" | "hair" | "outfit" | "extras" | "backdrop";
const tabs: { id: Tab; label: string }[] = [
  { id: "face", label: "Face" }, { id: "hair", label: "Hair" }, { id: "outfit", label: "Outfit" }, { id: "extras", label: "Extras" }, { id: "backdrop", label: "Backdrop" },
];
const napLabel = (s: number) => (s < 60 ? `${s} sec` : `${s / 60} min`);
const moodDot: Partial<Record<AvatarMood, string>> = { sleepy: "bg-[oklch(0.75_0.14_75)]", paying: "bg-[oklch(0.8_0.16_85)]", celebrate: "bg-[oklch(0.7_0.2_330)]" };

export function ProfilePage() {
  const name = useSession()?.name ?? "";
  const p = useProfile();
  const mood = useEngineMood(true);
  const [snapshot] = useState(p);
  const [tab, setTab] = useState<Tab>("face");
  const [hot, setHot] = useState<string | null>(null);
  const current = matchPreset(p.avatar);
  const changed = JSON.stringify(snapshot) !== JSON.stringify(p);

  const setAv = (patch: Partial<AvatarConfig>) => { haptic(); updateProfile(name, (cur) => ({ avatar: { ...cur.avatar, ...patch } })); };
  const pickPreset = (id: string) => {
    const pr = avatarLibrary.find((x) => x.id === id)!;
    haptic();
    // Keep a name the user chose; follow the character's name otherwise.
    updateProfile(name, (cur) => ({ avatar: { ...pr.config, extras: [...pr.config.extras] }, avatarName: avatarLibrary.some((x) => x.name === cur.avatarName) ? pr.name : cur.avatarName }));
    avatarEngine.pulse("hello", 1400);
  };
  const surprise = () => { haptic(10); updateProfile(name, { avatar: shuffleAvatar() }); avatarEngine.pulse("celebrate", 1800); };
  const undo = () => { haptic(); updateProfile(name, snapshot); };

  return (
    <>
      <SectionHead eyebrow="Account" title="My profile"
        sub={<>Your avatar lives in the top bar on every page. It naps when you&apos;re away, gets excited when you type and counts coins when money moves.</>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-g lg:grid-cols-12">
        {/* Stage */}
        <div className="min-w-0 lg:col-span-5">
          <div className="lg:sticky lg:top-2">
            <Widget innerClassName="av-stage p-pad flex flex-col items-center text-center">
              <div className="pt-2"><MyAvatar size="min(300px, 64vw)" depth poke badge label={`${p.avatarName}, your avatar`} /></div>
              <p className="type-title-2 mt-6">{p.avatarName}</p>
              <p className="type-footnote mt-1 flex items-center gap-1.5 text-muted-foreground" aria-live="polite">
                <span className={`h-1.5 w-1.5 rounded-full ${moodDot[mood] ?? "bg-primary"}`} />{moodCaption[mood]}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {moodTester.map((m) => (
                  <motion.button key={m.mood} type="button" whileTap={{ scale: 0.95 }} onClick={() => { haptic(); avatarEngine.pulse(m.mood, m.mood === "sneeze" ? 1900 : 3200); }}
                    aria-pressed={mood === m.mood} className={`type-footnote h-8 rounded-full px-3 font-medium transition-colors ${mood === m.mood ? "bg-ink text-ink-foreground" : "capsule text-foreground"}`}>
                    {m.label}
                  </motion.button>
                ))}
              </div>
              <p className="type-footnote mt-3 text-muted-foreground">Poke {p.avatarName} three times quickly.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <GhostBtn onClick={surprise}><Dices className="h-4 w-4" /> Surprise me</GhostBtn>
                <GhostBtn onClick={undo} disabled={!changed}><Undo2 className="h-4 w-4" /> Undo changes</GhostBtn>
              </div>
            </Widget>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-g lg:col-span-7">
          <ProfileRewards i={1} />

          {/* Library */}
          <Widget i={2}>
            <CardHead title="Characters" sub="15 originals. Pick one, then make it yours." />
            <div className="mt-4 grid grid-cols-3 gap-2.5 min-[480px]:grid-cols-5">
              {avatarLibrary.map((pr) => (
                <button key={pr.id} type="button" onClick={() => pickPreset(pr.id)} aria-pressed={current?.id === pr.id} title={pr.vibe}
                  onPointerEnter={() => setHot(pr.id)} onPointerLeave={() => setHot((h) => (h === pr.id ? null : h))}
                  className="av-tile flex min-w-0 flex-col items-center gap-1.5 rounded-[20px] bg-surface-2 px-1.5 pb-2.5 pt-2">
                  <Avatar config={pr.config} size={68} still={hot !== pr.id} mood={hot === pr.id ? "hello" : "idle"} />
                  <span className="type-footnote w-full truncate font-medium">{pr.name}</span>
                </button>
              ))}
            </div>
          </Widget>

          {/* Make it yours */}
          <Widget i={3}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardHead title="Make it yours" sub="Every change shows up in the top bar right away." />
              <Segmented id="avatar-tabs" size="sm" value={tab} onChange={setTab} items={tabs} />
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className="mt-5 space-y-6">
                {tab === "face" && <>
                  <Label group label="Face shape"><Thumbs close base={p.avatar} field="jaw" ids={jaws} labels={jawLabels} onPick={(jaw) => setAv({ jaw })} /></Label>
                  <Label group label="Eye shape"><Thumbs close base={p.avatar} field="eyeShape" ids={eyeShapes} labels={eyeShapeLabels} onPick={(eyeShape) => setAv({ eyeShape })} /></Label>
                  <Label group label="Brows"><Thumbs close base={p.avatar} field="brows" ids={browStyles} labels={browLabels} onPick={(brows) => setAv({ brows })} /></Label>
                  <Label group label="Nose"><Thumbs close base={p.avatar} field="nose" ids={noses} labels={noseLabels} onPick={(nose) => setAv({ nose })} /></Label>
                  <Label group label="Lips"><Thumbs close base={p.avatar} field="lips" ids={lipStyles} labels={lipLabels} onPick={(lips) => setAv({ lips })} /></Label>
                  <Label group label="Skin"><Swatches value={p.avatar.skin} onPick={(skin) => setAv({ skin })} items={Object.entries(skins).map(([id, s]) => ({ id: id as AvatarConfig["skin"], label: s.label, fill: `radial-gradient(circle at 35% 30%, ${s.base}, ${s.shade})` }))} /></Label>
                  <Label group label="Eye colour"><Swatches value={p.avatar.eyes} onPick={(eyes) => setAv({ eyes })} items={Object.entries(eyeColors).map(([id, e]) => ({ id: id as AvatarConfig["eyes"], label: e.label, fill: `radial-gradient(circle, #20122E 30%, ${e.iris} 32%, ${e.iris} 62%, #fff 64%)` }))} /></Label>
                  <Label group label="Facial hair"><Thumbs base={p.avatar} field="facial" ids={facials} labels={facialLabels} onPick={(facial) => setAv({ facial })} /></Label>
                  <Label group label="Glasses"><Thumbs base={p.avatar} field="eyewear" ids={eyewears} labels={eyewearLabels} onPick={(eyewear) => setAv({ eyewear })} /></Label>
                </>}
                {tab === "hair" && <>
                  <Label group label="Style"><Thumbs base={p.avatar} field="hair" ids={hairStyles} labels={hairLabels} onPick={(hair) => setAv({ hair })} /></Label>
                  <Label group label="Colour"><Swatches value={p.avatar.hairColor} onPick={(hairColor) => setAv({ hairColor })} items={Object.entries(hairColors).map(([id, h]) => ({ id: id as AvatarConfig["hairColor"], label: h.label, fill: `radial-gradient(circle at 35% 30%, #fff8 0, ${h.hex} 45%)` }))} /></Label>
                </>}
                {tab === "outfit" && <>
                  <Label group label="Style"><Thumbs base={p.avatar} field="outfit" ids={outfits} labels={outfitLabels} onPick={(outfit) => setAv({ outfit })} /></Label>
                  <Label group label="Colours"><Swatches value={p.avatar.palette} onPick={(palette) => setAv({ palette })} items={Object.entries(palettes).map(([id, pl]) => ({ id: id as AvatarConfig["palette"], label: pl.label, fill: `conic-gradient(${pl.c[0]} 0 60%, ${pl.c[1]} 60% 82%, ${pl.c[2]} 82%)` }))} /></Label>
                </>}
                {tab === "extras" && <>
                  <Label group label="Headwear"><Thumbs base={p.avatar} field="headwear" ids={headwears} labels={headwearLabels} onPick={(headwear) => setAv({ headwear })} /></Label>
                  {p.avatar.headwear !== "none" && (
                    <Label group label={p.avatar.headwear === "hijab" ? "Hijab colour" : "Colour"}><Swatches value={p.avatar.headwearColor} onPick={(headwearColor) => setAv({ headwearColor })} items={Object.entries(paints).map(([id, pt]) => ({ id: id as AvatarConfig["headwearColor"], label: pt.label, fill: `radial-gradient(circle at 35% 30%, #fff9 0, ${pt.hex} 45%)` }))} /></Label>
                  )}
                  <Label group label="Little details" hint="Pick any">
                    <Chips multi items={extrasList.map((id) => ({ id, label: extraLabels[id] }))} value={p.avatar.extras}
                      onChange={(id: ExtraId) => setAv({ extras: p.avatar.extras.includes(id) ? p.avatar.extras.filter((x) => x !== id) : [...p.avatar.extras, id] })} />
                  </Label>
                </>}
                {tab === "backdrop" && (
                  <Label group label="Backdrop"><Swatches big value={p.avatar.backdrop} onPick={(backdrop) => setAv({ backdrop })} items={Object.entries(backdrops).map(([id, b]) => ({ id: id as AvatarConfig["backdrop"], label: b.label, fill: `radial-gradient(circle at 30% 22%, ${b.c[0]}, ${b.c[1]})` }))} /></Label>
                )}
              </motion.div>
            </AnimatePresence>
          </Widget>

          {/* Names and behaviour */}
          <Widget i={4}>
            <CardHead title="Names and behaviour" sub="Clients never see your avatar. They see your studio." />
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Label label="Your name" hint="Top bar and greeting">
                <input className={fieldCls} value={p.displayName} placeholder={name || "Your name"} maxLength={40} onChange={(e) => updateProfile(name, { displayName: e.target.value })} />
              </Label>
              <Label label="What you do">
                <input className={fieldCls} value={p.headline} placeholder="Brand designer, Pune" maxLength={60} onChange={(e) => updateProfile(name, { headline: e.target.value })} />
              </Label>
              <Label label="Your avatar's name" className="sm:col-span-2">
                <input className={fieldCls} value={p.avatarName} maxLength={24} onChange={(e) => updateProfile(name, { avatarName: e.target.value })} onBlur={(e) => { if (!e.target.value.trim()) updateProfile(name, { avatarName: current?.name ?? "Buddy" }); }} />
              </Label>
            </div>
            <div className="mt-5 space-y-5">
              <ToggleRow label="Living avatar" hint="Naps when you're away, gets excited when you type, counts coins on Money" on={p.living} onChange={(living) => updateProfile(name, { living })} />
              {p.living && (
                <Label group label="Nap after" hint="No mouse, keys or scrolling for this long">
                  <Chips items={napChoices.map((s) => ({ id: String(s), label: napLabel(s) }))} value={String(p.napAfter)} onChange={(v) => updateProfile(name, { napAfter: Number(v) })} />
                </Label>
              )}
            </div>
            <p className="type-footnote mt-5 text-muted-foreground">Saved on this device as you go.</p>
          </Widget>
        </div>
      </div>
    </>
  );
}

function CardHead({ title, sub }: { title: string; sub: ReactNode }) {
  return (
    <header className="min-w-0">
      <h2 className="type-headline">{title}</h2>
      <p className="type-footnote mt-0.5 text-muted-foreground">{sub}</p>
    </header>
  );
}

/** Round colour swatches. */
function Swatches<T extends string>({ items, value, onPick, big }: { items: { id: T; label: string; fill: string }[]; value: T; onPick: (v: T) => void; big?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {items.map((it) => (
        <button key={it.id} type="button" onClick={() => onPick(it.id)} aria-pressed={value === it.id} aria-label={it.label} title={it.label}
          className={`av-tile grid shrink-0 place-items-center rounded-full ${big ? "h-12 w-12" : "h-10 w-10"}`}>
          <span className={`block rounded-full shadow-[inset_0_1px_1px_oklch(1_0_0/0.5),inset_0_-2px_4px_oklch(0.2_0_0/0.18)] ${big ? "h-10 w-10" : "h-8 w-8"}`} style={{ background: it.fill }} />
        </button>
      ))}
    </div>
  );
}

/** Option tiles that preview your own avatar wearing each option. `close` frames just the face (face options). */
function Thumbs<F extends "hair" | "outfit" | "headwear" | "eyewear" | "facial" | "jaw" | "eyeShape" | "brows" | "nose" | "lips">({ base, field, ids, labels, onPick, close }: {
  base: AvatarConfig; field: F; ids: readonly AvatarConfig[F][]; labels: Record<AvatarConfig[F], string>; onPick: (v: AvatarConfig[F]) => void; close?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5 min-[480px]:grid-cols-4 sm:grid-cols-5 xl:grid-cols-6">
      {ids.map((id) => (
        <button key={id} type="button" onClick={() => onPick(id)} aria-pressed={base[field] === id}
          className="av-tile flex min-w-0 flex-col items-center gap-1.5 rounded-[18px] bg-surface-2 px-1 pb-2 pt-2">
          <Avatar config={{ ...base, [field]: id }} size={60} still closeup={close} />
          <span className="type-footnote w-full truncate text-center font-medium">{labels[id]}</span>
        </button>
      ))}
    </div>
  );
}
