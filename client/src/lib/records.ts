import { emptyPipeline } from "@/data/pipeline";
import { emptyMarketing } from "@/data/marketing";
import { storeKeys } from "./session";
import { saveRecords } from "@/app/actions/records";
import { toast } from "sonner";

export type Stored = {
  bucket: string;
  id: string;
  revision: string;
  payload: unknown;
};
const profile = "verdant-profile:v1";
const mapping: Record<string, string> = {
  [profile]: "profile",
  [storeKeys.meetings]: "meetings",
  [storeKeys.tickets]: "tickets",
  [storeKeys.connections]: "connections",
  [storeKeys.automations]: "automations",
  [storeKeys.methods]: "methods",
  [storeKeys.marketing]: "marketing",
  [storeKeys.reviews]: "reviews",
};
const pipeline = ["leads", "docs", "payments", "counters"];
const many = new Set(["leads", "docs", "payments", "meetings", "tickets", "reviews"]);
const index = (b: string, id: string) => JSON.stringify([b, id]);

type Cloud = { absorb(bucket: string, fresh: Stored[], set: (byId: Map<string, unknown>) => void): boolean };
/** The signed-in workspace's sync, so a refresh can fold in what others (a client) changed. */
let active: Cloud | null = null;
export const activeCloud = () => active;

export function cloudStore(workspace: string, rows: Stored[]) {
  let saving = 0;
  let muted = false;
  const current = new Map(rows.map((r) => [index(r.bucket, r.id), r]));
  function value(bucket: string) {
    if (many.has(bucket))
      return rows.filter((r) => r.bucket === bucket).map((r) => r.payload);
    return (
      current.get(index(bucket, "single"))?.payload ??
      (bucket === "profile"
        ? null
        : bucket === "counters"
          ? emptyPipeline.counters
          : bucket === "methods"
            ? []
            : bucket === "marketing"
              ? emptyMarketing
              : {})
    );
  }
  const seeds: Record<string, unknown> = Object.fromEntries(
    Object.entries(mapping).map(([k, b]) => [k, value(b)]),
  );
  seeds[storeKeys.pipeline] = Object.fromEntries(
    pipeline.map((b) => [b, value(b)]),
  );
  let queue = Promise.resolve();
  const blocked = new Set<string>();
  function change(key: string, old: unknown, next: unknown) {
    if (muted) return;
    const changes = [];
    const buckets =
      key === storeKeys.pipeline
        ? pipeline
        : mapping[key]
          ? [mapping[key]]
          : [];
    for (const bucket of buckets) {
      const part = (v: unknown) =>
        key === storeKeys.pipeline ? (v as Record<string, unknown>)[bucket] : v;
      if (part(old) === part(next)) continue;
      const entries = (v: unknown) =>
        many.has(bucket)
          ? new Map((part(v) as { id: string }[]).map((r) => [r.id, r]))
          : new Map([["single", part(v)]]);
      const before = entries(old),
        after = entries(next);
      for (const id of new Set([...before.keys(), ...after.keys()])) {
        const payload = after.get(id) ?? null;
        if (before.get(id) === payload) continue;
        const k = index(bucket, id),
          previous = current.get(k)?.revision ?? null;
        const row = { bucket, id, revision: crypto.randomUUID(), payload };
        changes.push({ ...row, previous });
        if (payload === null) current.delete(k);
        else current.set(k, row);
      }
    }
    if (!changes.length) return;
    const batch = changes;
    saving++;
    queue = queue.then(async () => {
      const keys = batch.map((r) => index(r.bucket, r.id));
      if (
        !keys.some((k) => blocked.has(k)) &&
        (await saveRecords(workspace, batch).catch(() => false))
      ) {
        saving--;
        return;
      }
      saving--;
      keys.forEach((k) => blocked.add(k));
      toast.error(
        "Changes weren’t saved. Check your access or reload to see the latest records.",
        {
          duration: Infinity,
          action: { label: "Reload", onClick: () => location.reload() },
        },
      );
    });
  }
  /**
   * Fold in rows that changed on the server (a client signed, asked for changes, said it's paid).
   * Skipped while this tab is saving, so a refresh never undoes a change on its way. `set` gets
   * the server's copies by id and applies them without saving them back.
   */
  function absorb(bucket: string, fresh: Stored[], set: (byId: Map<string, unknown>) => void) {
    if (saving) return false;
    const changed = fresh.filter((r) => r.bucket === bucket && current.get(index(bucket, r.id))?.revision !== r.revision);
    if (!changed.length) return false;
    changed.forEach((r) => current.set(index(bucket, r.id), r));
    muted = true;
    try {
      set(new Map(changed.map((r) => [r.id, r.payload])));
    } finally {
      muted = false;
    }
    return true;
  }
  const cloud = { seeds, change, absorb };
  active = cloud;
  return cloud;
}
