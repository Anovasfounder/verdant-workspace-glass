import { describe, expect, test } from "bun:test";
import {
  avatarLibrary, backdrops, creatureLibrary, creatures, everyAvatar, browStyles, defaultProfile, eyeShapes, jaws, lipStyles, noses, eyeColors, eyewears, extrasList, facials, hairColors, hairStyles, headwears, matchPreset, normalizeAvatar,
  normalizeProfile, outfits, paints, palettes, pickMood, presetFor, shuffleAvatar, skins, tone, type MoodSignals,
} from "@/data/avatars";

const base: MoodSignals = { now: 100_000, lastActive: 99_000, typingUntil: 0, hidden: false, pay: false, search: false, pulse: null, sleepAfter: 60_000, living: true };

describe("avatar library", () => {
  test("has 15 characters with unique ids and names", () => {
    expect(avatarLibrary).toHaveLength(15);
    expect(new Set(avatarLibrary.map((p) => p.id)).size).toBe(15);
    expect(new Set(avatarLibrary.map((p) => p.name)).size).toBe(15);
  });

  test("every character uses options that exist", () => {
    for (const { config: c } of avatarLibrary) {
      expect(c.skin in skins).toBe(true);
      expect(c.eyes in eyeColors).toBe(true);
      expect(hairStyles).toContain(c.hair);
      expect(c.hairColor in hairColors).toBe(true);
      expect(outfits).toContain(c.outfit);
      expect(c.palette in palettes).toBe(true);
      expect(headwears).toContain(c.headwear);
      expect(c.headwearColor in paints).toBe(true);
      expect(eyewears).toContain(c.eyewear);
      expect(facials).toContain(c.facial);
      expect(jaws).toContain(c.jaw);
      expect(eyeShapes).toContain(c.eyeShape);
      expect(browStyles).toContain(c.brows);
      expect(noses).toContain(c.nose);
      expect(lipStyles).toContain(c.lips);
      for (const x of c.extras) expect(extrasList).toContain(x);
      expect(c.backdrop in backdrops).toBe(true);
    }
  });

  test("every outfit appears in at least one character", () => {
    for (const o of outfits) expect(avatarLibrary.some((p) => p.config.outfit === o)).toBe(true);
  });

  test("no two characters share a face", () => {
    const faces = avatarLibrary.map(({ config: c }) => [c.jaw, c.eyeShape, c.brows, c.nose, c.lips].join("/"));
    expect(new Set(faces).size).toBe(avatarLibrary.length);
  });

  test("every face option appears in at least one character", () => {
    for (const j of jaws) expect(avatarLibrary.some((p) => p.config.jaw === j)).toBe(true);
    for (const e of eyeShapes) expect(avatarLibrary.some((p) => p.config.eyeShape === e)).toBe(true);
    for (const b of browStyles) expect(avatarLibrary.some((p) => p.config.brows === b)).toBe(true);
    for (const n of noses) expect(avatarLibrary.some((p) => p.config.nose === n)).toBe(true);
    for (const l of lipStyles) expect(avatarLibrary.some((p) => p.config.lips === l)).toBe(true);
  });

  test("an avatar saved before faces existed gets its character's face", () => {
    const rohan = avatarLibrary.find((p) => p.id === "rohan")!.config;
    const { jaw: _j, eyeShape: _e, brows: _b, nose: _n, lips: _l, ...old } = rohan;
    expect(normalizeAvatar(old, avatarLibrary[0]!.config)).toEqual(rohan);
    expect(matchPreset(normalizeAvatar(old))?.id).toBe("rohan");
  });

  test("matchPreset finds the character a config came from", () => {
    for (const p of avatarLibrary) expect(matchPreset(p.config)?.id).toBe(p.id);
    expect(matchPreset({ ...avatarLibrary[0]!.config, backdrop: "midnight" })).toBeNull();
  });
});

describe("creatures", () => {
  test("every creature appears once, ids and names unique across the picker", () => {
    expect(creatureLibrary.map((p) => p.config.creature).sort()).toEqual([...creatures].sort());
    expect(new Set(everyAvatar.map((p) => p.id)).size).toBe(everyAvatar.length);
    expect(new Set(everyAvatar.map((p) => p.name)).size).toBe(everyAvatar.length);
    for (const { config: c } of creatureLibrary) {
      expect(c.palette in palettes).toBe(true);
      expect(c.backdrop in backdrops).toBe(true);
    }
  });

  test("a creature stays a creature and a person stays a person through normalize", () => {
    for (const p of creatureLibrary) {
      expect(normalizeAvatar(p.config)).toEqual(p.config);
      expect(matchPreset(p.config)?.id).toBe(p.id);
    }
    expect(normalizeAvatar(avatarLibrary[2]!.config, creatureLibrary[0]!.config).creature).toBeUndefined();
    expect(normalizeAvatar({ ...creatureLibrary[0]!.config, creature: "dragon" as never }).creature).toBeUndefined();
    expect(normalizeAvatar(undefined, creatureLibrary[3]!.config).creature).toBe(creatureLibrary[3]!.config.creature);
  });
});

describe("profile", () => {
  test("the same name always starts with the same character", () => {
    expect(presetFor("Rupam Das").id).toBe(presetFor("  rupam das ").id);
    expect(defaultProfile("Rupam Das").avatarName).toBe(presetFor("Rupam Das").name);
    expect(defaultProfile("").avatar).toEqual(creatureLibrary[0]!.config);
    expect(defaultProfile("Rupam Das").avatar.creature).toBeDefined();
  });

  test("normalize repairs unknown or missing values", () => {
    const fixed = normalizeAvatar({ hair: "mohawk" as never, skin: "green" as never, extras: ["hoops", "cape" as never] }, avatarLibrary[1]!.config);
    expect(fixed.hair).toBe(avatarLibrary[1]!.config.hair);
    expect(fixed.skin).toBe(avatarLibrary[1]!.config.skin);
    expect(fixed.extras).toEqual(["hoops"]);
    const p = normalizeProfile({ napAfter: 7, avatarName: "  ", living: false }, "Asha");
    expect(p.napAfter).toBe(60);
    expect(p.avatarName).toBe(defaultProfile("Asha").avatarName);
    expect(p.living).toBe(false);
  });

  test("shuffle only produces valid options", () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 50; i++) {
      const c = shuffleAvatar(rand);
      expect(normalizeAvatar(c)).toEqual(c);
    }
  });
});

describe("pickMood", () => {
  test("idle when active and nothing special is happening", () => expect(pickMood(base)).toBe("idle"));
  test("sleepy after the nap time or when the tab is hidden", () => {
    expect(pickMood({ ...base, lastActive: 100_000 - 60_000 })).toBe("sleepy");
    expect(pickMood({ ...base, hidden: true })).toBe("sleepy");
  });
  test("typing while a key was pressed in a field recently", () => expect(pickMood({ ...base, typingUntil: 100_500 })).toBe("typing"));
  test("thinking while search is open", () => expect(pickMood({ ...base, search: true })).toBe("thinking"));
  test("paying beats typing and thinking", () => expect(pickMood({ ...base, pay: true, typingUntil: 100_500, search: true })).toBe("paying"));
  test("a pulse beats everything, until it ends", () => {
    expect(pickMood({ ...base, hidden: true, pay: true, pulse: { mood: "celebrate", until: 100_100 } })).toBe("celebrate");
    expect(pickMood({ ...base, pulse: { mood: "celebrate", until: 99_999 } })).toBe("idle");
  });
  test("a still avatar (living off) stays idle", () => expect(pickMood({ ...base, living: false, hidden: true, pay: true })).toBe("idle"));
});

test("tone mixes toward black and white", () => {
  expect(tone("#808080", -1)).toBe("#000000");
  expect(tone("#808080", 1)).toBe("#ffffff");
  expect(tone("#ff0000", 0)).toBe("#ff0000");
});
