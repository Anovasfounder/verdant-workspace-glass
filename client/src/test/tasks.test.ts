import { expect, test } from "bun:test";
import { profileStore, updateProfile } from "@/lib/profile";
import { setAccountScope } from "@/lib/store";
import { readTasks, updateTasks } from "@/lib/tasks";
import { writes } from "@/server/records";

test("personal tasks survive profile changes and migrate only on edit", () => {
  const profile = "verdant-profile:v1";
  const old = [{ id: "1", text: "Review the scope", done: false }];
  const key = "todo:account:test-owner";
  const saves: unknown[] = [];
  localStorage.setItem(key, JSON.stringify(old));
  try {
    setAccountScope("test-owner", { [profile]: { displayName: "Test owner" } }, true, (_, __, next) => saves.push(next));
    expect(readTasks(key, [])).toEqual(old);
    expect(saves).toHaveLength(0);
    const done = updateTasks(key, [], (list) => list.map((t) => ({ ...t, done: true })));
    expect(profileStore.get()?.displayName).toBe("Test owner");
    updateProfile("Test owner", { headline: "Owner" });
    expect(readTasks(key, [])).toEqual(done);
    const [saved] = writes.parse([{ bucket: "profile", id: "single", payload: saves.at(-1), previous: null, revision: crypto.randomUUID() }]);
    expect(saved?.payload).toMatchObject({ headline: "Owner", todos: done });
    setAccountScope("test-mate", { [profile]: null }, true);
    expect(readTasks("todo:account:test-mate", [])).toEqual([]);
  } finally {
    localStorage.removeItem(key);
    setAccountScope("");
  }
});
