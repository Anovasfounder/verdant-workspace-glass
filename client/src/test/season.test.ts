import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import {
  cleanSeason,
  defaultSeason,
  festivals,
  greetingFor,
  nextWindow,
  sceneFor,
} from "@/data/season";

const on = (y: number, m: number, d: number, over = {}) => {
  const s = sceneFor({ ...defaultSeason, ...over }, new Date(y, m - 1, d, 13));
  return s && [s.weather, s.festival];
};

test("automatic follows the season, and a festival takes over on its days", () => {
  expect(on(2026, 12, 23)).toEqual(["snow", "christmas"]);
  expect(on(2026, 12, 31)).toEqual([null, "newyear"]);
  expect(on(2027, 1, 2)).toEqual([null, "newyear"]);
  expect(on(2027, 1, 3)).toEqual(["snow", null]);
  expect(on(2027, 8, 15)).toEqual([null, "independence"]);
  expect(on(2027, 8, 16)).toEqual(["rain", null]);
  expect([
    on(2027, 10, 26),
    on(2027, 10, 27),
    on(2027, 10, 30),
    on(2027, 10, 31),
  ]).toEqual([
    ["leaves", null],
    [null, "diwali"],
    [null, "diwali"],
    ["leaves", null],
  ]);
  for (let m = 1; m <= 12; m++) expect(on(2027, m, 7)?.[0]).toBeTruthy();
});

test("switched-off scenes, a chosen pair, and off", () => {
  expect(on(2026, 12, 23, { skip: ["christmas"] })).toEqual(["snow", null]);
  expect(on(2026, 12, 23, { skip: ["christmas", "snow"] })).toBeNull();
  expect(
    on(2026, 5, 1, { mode: "pick", weather: "rain", festival: "eid" }),
  ).toEqual(["rain", "eid"]);
  expect(on(2026, 5, 1, { mode: "pick" })).toBeNull();
  expect(on(2026, 12, 23, { mode: "off" })).toBeNull();
  expect(
    greetingFor({ weather: null, festival: "diwali", strength: "full" }),
  ).toBe("Happy Diwali");
  expect(
    greetingFor({ weather: "snow", festival: null, strength: "full" }),
  ).toBeNull();
});

test("festival windows never overlap, and unknown stored values are dropped", () => {
  for (const year of [2027, 2028, 2029, 2030]) {
    const spans = festivals
      .map((f) => nextWindow(f.id, new Date(year, 0, 5))!)
      .sort((a, b) => +a[0] - +b[0]);
    for (let i = 1; i < spans.length; i++)
      expect(+spans[i]![0]).toBeGreaterThan(+spans[i - 1]![1]);
  }
  expect(
    cleanSeason({
      mode: "x",
      weather: "lava",
      festival: "holi",
      skip: ["snow", "snow", 4],
      strength: "soft",
    }),
  ).toEqual({
    mode: "auto",
    weather: null,
    festival: "holi",
    skip: ["snow"],
    strength: "soft",
  });
  expect(cleanSeason(null)).toEqual(defaultSeason);
});

test("everyone reads the setting, only a founder changes it", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle")
      .filter((n) => n.endsWith(".sql"))
      .sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(),
      other = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const actor = (id: string) =>
      db.query("select set_config('app.user_id',$1,false)", [id]);
    const read = async () =>
      (await db.query<{ s: unknown }>("select app.season() as s")).rows[0]!.s;
    const set = () =>
      db.query("select app.set_season($1::jsonb)", [
        JSON.stringify({ mode: "off" }),
      ]);
    expect(await read()).toBeNull();
    await actor(other);
    await expect(set()).rejects.toThrow();
    await expect(
      db.query("insert into app.site_season(setting) values ('{}')"),
    ).rejects.toThrow();
    await actor(founder);
    await set();
    await set();
    await actor(other);
    expect(await read()).toEqual({ mode: "off" });
  } finally {
    await db.close();
  }
});
