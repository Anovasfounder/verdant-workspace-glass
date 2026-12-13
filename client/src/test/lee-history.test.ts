import { afterEach, describe, expect, test } from "bun:test";
import { aiReply } from "@/data/assistant";
import {
  emptyLeeHistory,
  readLeeHistory,
  saveLeeHistory,
  searchLeeThreads,
  type LeeThread,
} from "@/data/lee-history";
import { emptyWorkspace } from "@/data/workspace";

const key = "test:lee-history";
const at = "2026-12-13T19:00:00Z";
const thread: LeeThread = {
  id: "one",
  title: "Today",
  messages: [
    { id: "one-q", from: "me", text: "Plan my day" },
    {
      id: "one",
      from: "ai",
      pending: false,
      ms: 50,
      at,
      reply: {
        tag: "Lee",
        text: "Two priorities",
        steps: ["Check revisions", "Review the proposal"],
        action: { type: "todo", text: "Follow up", summary: "Add a reminder" },
      },
    },
  ],
};

describe("Lee conversations", () => {
  afterEach(() => localStorage.removeItem(key));

  test("history keeps the answer and time without restoring executable actions", () => {
    saveLeeHistory(
      key,
      { activeId: "one", threads: [thread] },
      emptyLeeHistory,
    );
    const saved = readLeeHistory(key);
    expect(saved.activeId).toBe("one");
    const answer = saved.threads[0].messages[1];
    expect(answer).toMatchObject({ at, actionNote: "Add a reminder" });
    expect(answer.from === "ai" && answer.reply?.action).toBeUndefined();
    expect(readLeeHistory(key + ":other")).toEqual(emptyLeeHistory);
  });

  test("search finds the title, question, reply and individual steps", () => {
    const threads = [{ id: "two", title: "Budget", messages: [] }, thread];
    for (const query of ["Today", "my day", "  PRIORITIES ", "proposal"]) {
      expect(searchLeeThreads(threads, query)).toEqual([thread]);
    }
    expect(searchLeeThreads(threads, "   ")).toEqual(threads);
    expect(searchLeeThreads(threads, "unrelated")).toEqual([]);
  });

  test("greeting Lee in either demo opens with relevant prompts", () => {
    const ctx = { name: "Dee Patel", data: emptyWorkspace, projects: [] };
    for (const who of ["client", "freelancer"] as const) {
      const reply = aiReply("Hi Lee!", who, ctx);
      expect(reply.mood).toBe("hello");
      expect(reply.text).toContain("Hi Dee");
      expect(reply.prompts?.length).toBeGreaterThan(0);
    }
  });
});
