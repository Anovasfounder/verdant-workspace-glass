import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { avatarLibrary, creatureLibrary, everyAvatar, matchPreset, type AvatarPreset } from "@/data/avatars";
import { Avatar } from "@/components/avatar/Avatar";
import { MyAvatar } from "@/components/avatar/MyAvatar";
import { avatarEngine } from "@/components/avatar/engine";
import { updateProfile, useProfile } from "@/lib/profile";
import { useSession } from "@/lib/session";
import { Label, ToggleRow, fieldCls } from "./Forms";
import { haptic } from "./Sheet";
import { SectionHead, Widget } from "./Widgets";

/**
 * My profile (opened from the profile menu). Kept minimal: who you are, an avatar picked from
 * the character library, and your name and headline. Saves as you go. Clients never see this.
 * Spec: .claude/skills/avatars/SKILL.md.
 */
export function ProfilePage() {
  const name = useSession()?.name ?? "";
  const p = useProfile();
  const current = matchPreset(p.avatar);
  const shown = p.displayName.trim() || name || "You";

  const pick = (id: string) => {
    const pr = everyAvatar.find((x) => x.id === id);
    if (!pr) return;
    haptic();
    // Keep a name the user chose; follow the character's name otherwise.
    updateProfile(name, (cur) => ({ avatar: { ...pr.config, extras: [...pr.config.extras] }, avatarName: everyAvatar.some((x) => x.name === cur.avatarName) ? pr.name : cur.avatarName }));
    avatarEngine.pulse("hello", 1400);
  };

  return (
    <>
      <SectionHead eyebrow="Account" title="My profile" sub="Your name and avatar show in the top bar. Clients see your studio, not your avatar." />
      <div className="flex max-w-[880px] flex-col gap-g">
        <Widget>
          <div className="flex items-center gap-4">
            <MyAvatar size={64} label={`${shown}, your avatar`} />
            <div className="min-w-0">
              <p className="type-headline truncate">{shown}</p>
              <p className="type-footnote truncate text-muted-foreground">{p.headline.trim() || "Add what you do below"}</p>
            </div>
          </div>
        </Widget>

        <Widget i={1}>
          <CardHead title="Avatar" sub="Pick the one that feels like you." />
          <PresetGrid title="Creatures" list={creatureLibrary} current={current?.id} onPick={pick} />
          <PresetGrid title="People" list={avatarLibrary} current={current?.id} onPick={pick} />
        </Widget>

        <Widget i={2}>
          <CardHead title="Details" sub="Saved on this device as you go." />
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Label label="Your name" hint="Top bar and greeting">
              <input className={fieldCls} value={p.displayName} placeholder={name || "Your name"} maxLength={40} onChange={(e) => updateProfile(name, { displayName: e.target.value })} />
            </Label>
            <Label label="What you do">
              <input className={fieldCls} value={p.headline} placeholder="Brand designer, Pune" maxLength={60} onChange={(e) => updateProfile(name, { headline: e.target.value })} />
            </Label>
          </div>
          <div className="mt-5">
            <ToggleRow label="Animated avatar" hint="Reacts while you work and rests when you're away" on={p.living} onChange={(living) => updateProfile(name, { living })} />
          </div>
        </Widget>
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

function PresetGrid({ title, list, current, onPick }: { title: string; list: AvatarPreset[]; current: string | undefined; onPick: (id: string) => void }) {
  return (
    <section className="mt-4">
      <p className="type-caption text-muted-foreground">{title}</p>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
        {list.map((pr) => {
          const on = current === pr.id;
          return (
            <button key={pr.id} type="button" onClick={() => onPick(pr.id)} aria-pressed={on} aria-label={`${pr.name}: ${pr.vibe}`} title={`${pr.name} · ${pr.vibe}`}
              className={`relative grid place-items-center rounded-[16px] py-2 transition-colors ${on ? "bg-muted" : "hover:bg-muted/60"}`}>
              <span className={`rounded-full ${on ? "ring-2 ring-foreground ring-offset-2 ring-offset-surface" : ""}`}><Avatar config={pr.config} size={52} still /></span>
              {on && <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-foreground text-background"><Check className="h-2.5 w-2.5" /></span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
