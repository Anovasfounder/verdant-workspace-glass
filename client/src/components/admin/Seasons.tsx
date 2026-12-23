"use client";

import { useRef, useState } from "react";
import { setSeason } from "@/app/actions/founder";
import { Chips, GhostBtn, InkBtn } from "@/components/portal/Forms";
import { SectionHead, Segmented, Switch } from "@/components/portal/Widgets";
import { SeasonScene } from "@/components/season/SeasonScene";
import {
  festivals,
  greetingFor,
  nextWindow,
  sceneFor,
  weathers,
  type FestivalId,
  type SceneId,
  type SeasonSetting,
  type WeatherId,
} from "@/data/season";
import { useReducedMotion } from "@/lib/motion-pref";
import { useFounder } from "./data";
import { Card, useToast } from "./Kit";

const day = (d: Date) =>
  d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dates = ([a, b]: [Date, Date]) =>
  a.getTime() === b.getTime() ? day(a) : `${day(a)} to ${day(b)}`;
const month = (m: number) =>
  new Date(2026, m - 1, 1).toLocaleDateString("en-IN", { month: "short" });
const nameOf = (id: SceneId | null) =>
  [...weathers, ...festivals].find((x) => x.id === id)?.label;

export function SeasonsPage() {
  const { season } = useFounder();
  const [saved, setSaved] = useState(season);
  const [s, setS] = useState(season);
  const [look, setLook] = useState<SceneId | null>(null); // a calendar row being previewed
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();
  const still = useReducedMotion();
  const now = new Date();
  const change = (over: Partial<SeasonSetting>) => {
    setLook(null);
    setS((x) => ({ ...x, ...over }));
  };
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const today = sceneFor(s, now);
  const fest = festivals.find((f) => f.id === look);
  const shown = look
    ? {
        weather: fest ? fest.weather : (look as WeatherId),
        festival: fest?.id ?? null,
        strength: s.strength,
      }
    : today;
  const title = shown
    ? [nameOf(shown.festival), nameOf(shown.weather)]
        .filter(Boolean)
        .join(" with ")
    : "Nothing showing";

  const publish = async () => {
    setBusy(true);
    const ok = await setSeason(s).catch(() => false);
    setBusy(false);
    if (ok) setSaved(s);
    say(
      ok
        ? "Published. Homes pick it up within a minute, on their next load."
        : "Couldn't save that. Try again.",
    );
  };
  const toggle = (id: SceneId, on: boolean) =>
    change({ skip: on ? s.skip.filter((x) => x !== id) : [...s.skip, id] });
  const upcoming = festivals
    .map((f) => ({ f, w: nextWindow(f.id, now) }))
    .sort(
      (a, b) =>
        (a.w?.[0].getTime() ?? Infinity) - (b.w?.[0].getTime() ?? Infinity),
    );

  const row = (id: SceneId, label: string, when: string) => (
    <li
      key={id}
      className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0"
    >
      <button
        type="button"
        onClick={() => setLook(id)}
        aria-pressed={look === id}
        aria-label={`Preview ${label}`}
        className="min-w-0 flex-1 text-left"
      >
        <span className="type-subhead block truncate font-medium">
          {label}
          {look === id && (
            <span className="ml-2 font-normal text-muted-foreground">
              in preview
            </span>
          )}
        </span>
        <span className="type-footnote block truncate text-muted-foreground">
          {when}
        </span>
      </button>
      <Switch
        on={!s.skip.includes(id)}
        onChange={(on) => toggle(id, on)}
        label={`Show ${label}`}
      />
    </li>
  );

  return (
    <div>
      <SectionHead
        eyebrow="Seasons"
        title="Seasons"
        sub="The scene behind every workspace's home page. Client portals never show it."
      />
      <div className="gap-g grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[1.4fr_1fr]">
        <Card
          title={look ? `Preview: ${title}` : title}
          sub={
            still
              ? "Reduce motion is on for this device, so the scene is hidden here."
              : look
                ? "Only you see this preview."
                : dirty
                  ? "Not published yet."
                  : "What homes show today."
          }
          right={
            look ? (
              <GhostBtn onClick={() => setLook(null)}>Back to today</GhostBtn>
            ) : undefined
          }
        >
          <Stage scene={shown} />
        </Card>

        <Card i={1} title="What to show">
          <div className="flex flex-1 flex-col gap-5">
            <Segmented
              id="season-mode"
              fill
              value={s.mode}
              onChange={(mode) => change({ mode })}
              items={[
                { id: "auto", label: "Automatic" },
                { id: "pick", label: "Choose" },
                { id: "off", label: "Off" },
              ]}
            />
            <p className="type-subhead text-muted-foreground">
              {s.mode === "auto"
                ? "Follows the Indian seasons and festivals below, by date. It doesn't read live weather."
                : s.mode === "pick"
                  ? "Shows this pair every day until you change it."
                  : "Homes stay plain."}
            </p>
            {s.mode === "pick" && (
              <>
                <div>
                  <p className="type-footnote mb-2 font-medium text-muted-foreground">
                    Weather
                  </p>
                  <Chips<WeatherId | "none">
                    value={s.weather ?? "none"}
                    onChange={(v) =>
                      change({ weather: v === "none" ? null : v })
                    }
                    items={[{ id: "none", label: "None" }, ...weathers]}
                  />
                </div>
                <div>
                  <p className="type-footnote mb-2 font-medium text-muted-foreground">
                    Festival
                  </p>
                  <Chips<FestivalId | "none">
                    value={s.festival ?? "none"}
                    onChange={(v) =>
                      change({ festival: v === "none" ? null : v })
                    }
                    items={[{ id: "none", label: "None" }, ...festivals]}
                  />
                </div>
              </>
            )}
            {s.mode !== "off" && (
              <div>
                <p className="type-footnote mb-2 font-medium text-muted-foreground">
                  Amount
                </p>
                <Segmented
                  id="season-strength"
                  fill
                  value={s.strength}
                  onChange={(strength) => change({ strength })}
                  items={[
                    { id: "soft", label: "Light" },
                    { id: "full", label: "Full" },
                  ]}
                />
              </div>
            )}
            <div className="mt-auto flex justify-end gap-2">
              {dirty && (
                <GhostBtn onClick={() => change(saved)} disabled={busy}>
                  Undo
                </GhostBtn>
              )}
              <InkBtn onClick={publish} disabled={!dirty || busy}>
                {busy ? "Publishing…" : dirty ? "Publish" : "Published"}
              </InkBtn>
            </div>
          </div>
        </Card>
      </div>

      {s.mode === "auto" && (
        <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
          <Card
            i={2}
            title="Festivals"
            sub="A festival takes over from the season on its days. Tap one to preview it."
          >
            <ul>
              {upcoming.map(({ f, w }) =>
                row(
                  f.id,
                  f.label,
                  `${w ? dates(w) : "Dates not listed yet"} · ${f.hint}`,
                ),
              )}
            </ul>
          </Card>
          <Card
            i={3}
            title="Seasons"
            sub="Every other day. Tap one to preview it."
          >
            <ul>
              {weathers.map((w) =>
                row(
                  w.id,
                  w.label,
                  `${month(w.months[0])} to ${month(w.months.at(-1)!)} · ${w.hint}`,
                ),
              )}
            </ul>
          </Card>
        </div>
      )}
      {toast}
    </div>
  );
}

/** A small copy of the home page, so the scene has cards to land on. */
function Stage({ scene }: { scene: ReturnType<typeof sceneFor> }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className="season-stage min-h-[360px] flex-1 p-6 pt-16">
      <SeasonScene
        scene={scene}
        wait={60}
        frame={() => null}
        cards={() => box.current?.querySelectorAll("[data-card]") ?? []}
      />
      <p className="type-title font-semibold">
        {greetingFor(scene) ?? "Good morning"},<br />
        Founder.
      </p>
      <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            data-card
            className={`h-20 rounded-[20px] border border-border bg-surface-2 ${i === 2 ? "hidden sm:block" : ""}`}
          />
        ))}
      </div>
      <div
        data-card
        className="mt-6 h-16 rounded-[20px] border border-border bg-surface-2"
      />
    </div>
  );
}
