import { describe, expect, test } from "bun:test";
import { leeSteps } from "@/lib/lee-steps";

describe("leeSteps", () => {
  test("picks steps from the question's words", () => {
    expect(leeSteps("Which invoices are overdue for Acme's client project?", "freelancer")).toEqual([
      "Reading your question",
      "Checking invoices and payments",
      "Looking at your clients",
      "Going through your projects",
      "Writing the answer",
    ]);
  });
  test("falls back to the whole workspace", () => {
    expect(leeSteps("hello", "freelancer")).toEqual(["Reading your question", "Looking over your workspace", "Writing the answer"]);
  });
  test("a client never hears about leads or the studio's books", () => {
    const steps = leeSteps("any leads or unread chats?", "client").join(" ");
    expect(steps).not.toMatch(/leads|chats/);
  });
});
