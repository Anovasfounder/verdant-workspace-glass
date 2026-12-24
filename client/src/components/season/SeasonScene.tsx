"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  defaultSeason,
  greetingFor,
  sceneFor,
  type Scene,
  type SeasonSetting,
} from "@/data/season";
import { useReducedMotion } from "@/lib/motion-pref";
import "./season.css";

const CARDS = ".glass, .widget, .nest-card, .stat-card, .bg-wall";
/** The page's outer cards. The floating top bar is left out: it doesn't scroll with the scene. */
const pageCards = () =>
  [...document.querySelectorAll(`.home-frame :is(${CARDS})`)].filter(
    (el) => !el.parentElement?.closest(CARDS) && !el.closest(".sticky-top"),
  );
const pageFrame = () => document.querySelector(".app-frame");

/**
 * The seasonal scene: a wash of colour and one canvas. The engine loads after the page has
 * settled, so it never delays it. Reduce motion shows neither.
 */
export function SeasonScene({
  scene,
  cards = pageCards,
  frame = pageFrame,
  wait = 900,
}: {
  scene: Scene | null;
  cards?: () => Iterable<Element>;
  frame?: () => Element | null;
  wait?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ cards, frame });
  live.current = { cards, frame };
  const still = useReducedMotion();
  const { weather = null, festival = null, strength = "full" } = scene ?? {};
  const on = !still && !!(weather || festival);
  useEffect(() => {
    if (!on) return;
    let stop: (() => void) | null = null,
      gone = false;
    const t = window.setTimeout(() => {
      void import("@/lib/season-engine")
        .then(({ startSeason }) => {
          if (gone || !ref.current) return;
          stop = startSeason({
            canvas: ref.current,
            scene: { weather, festival, strength },
            ledges: () => live.current.cards(),
            frame: () => live.current.frame(),
          });
        })
        .catch(() => {
          /* Decoration: the page is fine without it. */
        });
    }, wait);
    return () => {
      gone = true;
      window.clearTimeout(t);
      stop?.();
    };
  }, [on, weather, festival, strength, wait]);
  if (!on) return null;
  return (
    <div aria-hidden className="season" data-look={festival ?? weather}>
      <div className="season-sky" />
      <canvas key={`${weather}-${festival}-${strength}`} ref={ref} />
    </div>
  );
}

const SceneNow = createContext<Scene | null>(null);
/** The festival's greeting ("Happy Diwali"), or null on an ordinary day. */
export const useSeasonGreeting = () => greetingFor(useContext(SceneNow));

/** Wraps the workspace home. The scene follows the visitor's own date, so it is worked out in the browser. */
export function Season({
  setting = defaultSeason,
  children,
}: {
  setting?: SeasonSetting | undefined;
  children: ReactNode;
}) {
  const [scene, setScene] = useState<Scene | null>(null);
  useEffect(() => setScene(sceneFor(setting, new Date())), [setting]);
  return (
    <SceneNow.Provider value={scene}>
      <SeasonScene scene={scene} />
      {children}
    </SceneNow.Provider>
  );
}
