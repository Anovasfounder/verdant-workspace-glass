import { afterAll, afterEach, expect, mock, test } from "bun:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

// Stands in for the animation: remembers where each run started and stops half way.
const runs: [number, number][] = [];
const real = { ...(await import("framer-motion")) };
mock.module("framer-motion", () => ({
  ...real,
  animate: (from: number, to: number, o: { onUpdate: (n: number) => void }) => {
    runs.push([from, to]);
    o.onUpdate(from + (to - from) / 2);
    return { stop() {} };
  },
}));
let less = false;
const pref = { ...(await import("@/lib/motion-pref")) };
mock.module("@/lib/motion-pref", () => ({ ...pref, reduceMotion: () => less }));
const { CountUp } = await import("@/components/portal/useCountUp");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mount() {
  const el = document.createElement("div");
  const root = createRoot(el);
  return { el, show: (to: number) => act(async () => root.render(createElement(CountUp, { to, format: (n: number) => `₹${n}` }))) };
}

// Module mocks outlive this file in bun, so put the real ones back.
afterAll(() => { mock.module("framer-motion", () => real); mock.module("@/lib/motion-pref", () => pref); });
afterEach(() => { runs.length = 0; less = false; });

test("counts from 0 once, then from the figure on screen", async () => {
  const { el, show } = mount();
  await show(50000);
  await show(62000);
  expect(runs).toEqual([[0, 50000], [25000, 62000]]);
  expect(el.textContent).toBe("₹43500");
});

test("shows the exact figure at once under reduced motion", async () => {
  less = true;
  const { el, show } = mount();
  await show(50000);
  await show(62000);
  expect(runs).toEqual([]);
  expect(el.textContent).toBe("₹62000");
});
