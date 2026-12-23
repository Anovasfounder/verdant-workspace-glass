// Project files for both sides, whichever way they are kept: storage on a real workspace, this
// browser on /demo (lib/demo-live.ts).
import { useEffect, useSyncExternalStore } from "react";
import { portalFileAnswerAction, portalFileLinkAction, portalFilesAction, projectFileLinkAction, projectFilesAction } from "@/app/actions/project-files";
import { demoAnswer, demoFileLink, demoFiles, demoPortalFiles, demoProjectFiles, demoViewer } from "./demo-live";
import { withoutOldVersions, type PortalFile } from "./project-files";
import { currentGeneration, isDemo } from "./store";

export type FileCommand = Parameters<typeof demoProjectFiles>[1];
export const projectFiles = async (projectId: string, cmd: FileCommand = { op: "list" }) => {
  const r = isDemo() ? demoProjectFiles(projectId, cmd) : await projectFilesAction(projectId, cmd);
  return r.ok ? { ...r, data: { ...r.data, files: withoutOldVersions(r.data.files) } } : r;
};
export const projectFileLink = async (projectId: string, id: string, inline = false) => (isDemo() ? demoFileLink(id) : projectFileLinkAction(projectId, id, inline));
export const portalFiles = async () => (isDemo() ? demoPortalFiles(demoViewer.get()) : portalFilesAction());
export const portalFileAnswer = async (id: string, op: "approve" | "changes", note = "") => (isDemo() ? demoAnswer(demoViewer.get(), id, op, note) : portalFileAnswerAction(id, op, note));
export const portalFileLink = async (id: string, inline = false) => (isDemo() ? demoFileLink(id) : portalFileLinkAction(id, inline));

/** Storage links download by themselves; the demo's own addresses need the file name spelled out. */
export function saveFile(url: string, name: string) {
  if (!url.startsWith("blob:") && !url.startsWith("/")) { window.location.assign(url); return; }
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
}

/* What the studio shared with this client: one list and one 30-second check, however many places show it. */
let shared: PortalFile[] | null = null;
let scope = -1;
let watchers = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const subs = new Set<() => void>();
const put = (next: PortalFile[] | null | ((f: PortalFile[] | null) => PortalFile[] | null)) => {
  const list = typeof next === "function" ? next(shared) : next;
  shared = list && withoutOldVersions(list);
  subs.forEach((f) => f());
};
async function pull() {
  if (document.hidden) return;
  const from = currentGeneration();
  const list = await portalFiles().catch(() => null);
  if (list && from === currentGeneration()) { scope = from; put(list); }
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

/** The files shared with this client. Null until they are known. */
export function usePortalFiles(on: boolean) {
  const files = useSyncExternalStore(subscribe, () => (scope === currentGeneration() ? shared : null), () => null);
  const sample = demoFiles.use();
  const who = demoViewer.use();
  const demo = isDemo();
  useEffect(() => {
    if (!on) return;
    if (watchers++ === 0) { void pull(); timer = setInterval(() => void pull(), 30_000); }
    return () => { if (--watchers === 0) clearInterval(timer); };
  }, [on]);
  // The demo's files live in this browser, so a change on the studio's side shows at once.
  useEffect(() => { if (on && demo) void pull(); }, [on, demo, sample, who]);
  return [on ? files : null, put] as const;
}
