// Seasonal scenes on the workspace home: which weather and festival to show on a given day.
// The founder console (Seasons) saves one SeasonSetting for everyone; drawing is in lib/season-engine.ts.

export const weathers = [
  {
    id: "snow",
    label: "Snow",
    hint: "Settles on the cards. Sweep it off.",
    months: [12, 1],
  },
  {
    id: "petals",
    label: "Spring petals",
    hint: "Drift down and rest on the cards.",
    months: [2, 3],
  },
  {
    id: "summer",
    label: "Summer",
    hint: "Dandelion seeds by day theme, fireflies by night.",
    months: [4, 5, 6],
  },
  {
    id: "rain",
    label: "Monsoon rain",
    hint: "Splashes on the cards. The pointer is an umbrella.",
    months: [7, 8, 9],
  },
  {
    id: "leaves",
    label: "Autumn leaves",
    hint: "Tumble, land and blow away.",
    months: [10, 11],
  },
] as const;
export type WeatherId = (typeof weathers)[number]["id"];

type Day = [month: number, day: number];
interface FestivalDef {
  id: string;
  label: string;
  hint: string;
  greeting: string;
  /** Weather that goes with it in Automatic. */
  weather: WeatherId | null;
  /** Fixed dates, first and last day (may cross into the next year). */
  span?: [Day, Day];
  /** Dates that move each year, and how many days before and after they show. */
  moves?: { days: Record<number, Day>; before: number; after: number };
}

// Holi, Eid and Diwali follow the moon: extend these before 2031. Eid can shift by a day with the sighting.
export const festivals = [
  {
    id: "christmas",
    label: "Christmas",
    hint: "String lights that swing, over snow.",
    greeting: "Happy holidays",
    weather: "snow",
    span: [
      [12, 18],
      [12, 30],
    ],
  },
  {
    id: "newyear",
    label: "New Year",
    hint: "Small fireworks. Click the page to launch one.",
    greeting: "Happy New Year",
    weather: null,
    span: [
      [12, 31],
      [1, 2],
    ],
  },
  {
    id: "sankranti",
    label: "Makar Sankranti",
    hint: "Kites that dodge the pointer.",
    greeting: "Happy Sankranti",
    weather: null,
    span: [
      [1, 13],
      [1, 15],
    ],
  },
  {
    id: "republic",
    label: "Republic Day",
    hint: "Saffron, white and green petals.",
    greeting: "Happy Republic Day",
    weather: null,
    span: [
      [1, 26],
      [1, 26],
    ],
  },
  {
    id: "holi",
    label: "Holi",
    hint: "Clouds of colour. Click to throw more.",
    greeting: "Happy Holi",
    weather: null,
    moves: {
      days: { 2027: [3, 22], 2028: [3, 11], 2029: [3, 1], 2030: [3, 20] },
      before: 1,
      after: 0,
    },
  },
  {
    id: "eid",
    label: "Eid al-Fitr",
    hint: "Hanging lanterns, stars and a crescent.",
    greeting: "Eid Mubarak",
    weather: null,
    moves: {
      days: { 2027: [3, 10], 2028: [2, 27], 2029: [2, 15], 2030: [2, 5] },
      before: 0,
      after: 1,
    },
  },
  {
    id: "independence",
    label: "Independence Day",
    hint: "Saffron, white and green petals.",
    greeting: "Happy Independence Day",
    weather: null,
    span: [
      [8, 15],
      [8, 15],
    ],
  },
  {
    id: "diwali",
    label: "Diwali",
    hint: "Diyas on the cards under a marigold garland.",
    greeting: "Happy Diwali",
    weather: null,
    moves: {
      days: {
        2026: [11, 8],
        2027: [10, 29],
        2028: [10, 17],
        2029: [11, 5],
        2030: [10, 26],
      },
      before: 2,
      after: 1,
    },
  },
] as const satisfies readonly FestivalDef[];
export type FestivalId = (typeof festivals)[number]["id"];
export type SceneId = WeatherId | FestivalId;

export interface SeasonSetting {
  /** auto follows the calendar, pick shows the chosen pair until changed, off shows nothing. */
  mode: "auto" | "pick" | "off";
  weather: WeatherId | null;
  festival: FestivalId | null;
  /** Scenes switched off in Automatic. */
  skip: SceneId[];
  strength: "soft" | "full";
}
export interface Scene {
  weather: WeatherId | null;
  festival: FestivalId | null;
  strength: "soft" | "full";
}

export const defaultSeason: SeasonSetting = {
  mode: "auto",
  weather: null,
  festival: null,
  skip: [],
  strength: "full",
};

const isWeather = (x: unknown): x is WeatherId =>
  weathers.some((w) => w.id === x);
const isFestival = (x: unknown): x is FestivalId =>
  festivals.some((f) => f.id === x);

/** Whatever was stored, as a setting this version understands. */
export function cleanSeason(raw: unknown): SeasonSetting {
  if (!raw || typeof raw !== "object") return defaultSeason;
  const s = raw as Record<string, unknown>;
  return {
    mode: s["mode"] === "pick" || s["mode"] === "off" ? s["mode"] : "auto",
    weather: isWeather(s["weather"]) ? s["weather"] : null,
    festival: isFestival(s["festival"]) ? s["festival"] : null,
    skip: Array.isArray(s["skip"])
      ? [
          ...new Set(
            s["skip"].filter(
              (x): x is SceneId => isWeather(x) || isFestival(x),
            ),
          ),
        ]
      : [],
    strength: s["strength"] === "soft" ? "soft" : "full",
  };
}

const midnight = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

function windowIn(f: FestivalDef, year: number): [Date, Date] | null {
  if (f.span) {
    const [[m1, d1], [m2, d2]] = f.span;
    return [
      new Date(year, m1 - 1, d1),
      new Date(m2 < m1 ? year + 1 : year, m2 - 1, d2),
    ];
  }
  const day = f.moves?.days[year];
  if (!day) return null;
  return [
    new Date(year, day[0] - 1, day[1] - f.moves!.before),
    new Date(year, day[0] - 1, day[1] + f.moves!.after),
  ];
}

/** The festival's current or next first and last day, or null when its dates aren't listed that far. */
export function nextWindow(id: FestivalId, now: Date): [Date, Date] | null {
  const f = festivals.find((x) => x.id === id)!,
    today = midnight(now),
    y = now.getFullYear();
  for (const year of [y - 1, y, y + 1]) {
    const w = windowIn(f, year);
    if (w && w[1] >= today) return w;
  }
  return null;
}

/** What to show on `now` (the visitor's own date). Null when there is nothing to draw. */
export function sceneFor(s: SeasonSetting, now: Date): Scene | null {
  if (s.mode === "off") return null;
  if (s.mode === "pick")
    return s.weather || s.festival
      ? { weather: s.weather, festival: s.festival, strength: s.strength }
      : null;
  const today = midnight(now);
  const fest = festivals.find((f) => {
    const w = !s.skip.includes(f.id) && nextWindow(f.id, now);
    return w && w[0] <= today;
  });
  const season = weathers.find((w) =>
    (w.months as readonly number[]).includes(now.getMonth() + 1),
  )!.id;
  const weather = fest ? fest.weather : season;
  const shown = weather && !s.skip.includes(weather) ? weather : null;
  return shown || fest
    ? { weather: shown, festival: fest?.id ?? null, strength: s.strength }
    : null;
}

export const greetingFor = (scene: Scene | null) =>
  festivals.find((f) => f.id === scene?.festival)?.greeting ?? null;
