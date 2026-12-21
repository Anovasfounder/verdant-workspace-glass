import type { Todo } from "@/data/workspace";
import { profileStore } from "./profile";
import { usesServerData } from "./store";

/** Use the previous account-specific list until the first edit saves it to the private profile. */
export function readTasks(key: string, fallback: Todo[]): Todo[] {
  const saved = usesServerData() && profileStore.get()?.todos;
  if (saved) return saved;
  try {
    const raw = localStorage.getItem(key);
    const list = raw && JSON.parse(raw);
    if (Array.isArray(list) && list.every((t) => typeof t?.id === "string" && t.id.length > 0 && t.id.length <= 128 &&
      typeof t.text === "string" && t.text.length > 0 && t.text.length <= 16000 && typeof t.done === "boolean")) return list;
  } catch { /* Keep the seed if the browser blocked storage or the old list is corrupt. */ }
  return fallback;
}

export function updateTasks(key: string, fallback: Todo[], change: (tasks: Todo[]) => Todo[]) {
  const todos = change(readTasks(key, fallback));
  if (usesServerData()) profileStore.set((p) => ({ ...p, todos }));
  else localStorage.setItem(key, JSON.stringify(todos));
  return todos;
}
