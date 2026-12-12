import { emptyPipeline } from "@/data/pipeline";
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
};
const pipeline = ["leads", "docs", "payments", "counters"];
const many = new Set(["leads", "docs", "payments", "meetings", "tickets"]);
const index = (b: string, id: string) => JSON.stringify([b, id]);

export function cloudStore(workspace: string, rows: Stored[]) {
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
    queue = queue.then(async () => {
      const keys = batch.map((r) => index(r.bucket, r.id));
      if (
        !keys.some((k) => blocked.has(k)) &&
        (await saveRecords(workspace, batch).catch(() => false))
      )
        return;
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
  return { seeds, change };
}
