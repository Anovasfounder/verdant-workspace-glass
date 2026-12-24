import { expect, test } from "bun:test";
import { giftLength, giftPerks } from "@/data/gifts";

test("gift lengths read naturally", () => {
  expect([30, 90, 180, 365, 730, 10, 1].map(giftLength)).toEqual(["1 month", "3 months", "6 months", "1 year", "2 years", "10 days", "1 day"]);
});

test("each plan's gift lists what it really unlocks", () => {
  expect(giftPerks("pro").map((p) => p.id)).toEqual(["lee", "unlimited", "portal", "storage"]);
  expect(giftPerks("pro").find((p) => p.id === "lee")?.title).toBe("500 Lee answers a month");
  expect(giftPerks("pro-plus").map((p) => p.id)).toContain("brand");
  const agency = giftPerks("agency");
  expect(agency[0]).toMatchObject({ id: "team", title: "Up to 25 teammates" });
  expect(agency.find((p) => p.id === "lee")?.title).toBe("5,000 Lee answers a month");
});
