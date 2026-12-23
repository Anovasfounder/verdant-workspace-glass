// What the server does on a real workspace, done in this browser for /demo: one conversation per
// client and the files of each project, shared by the studio's side (/demo) and the client's
// (/demo/client). The screens are the real ones; only the calls underneath end here.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ChatKind } from "@/data/chats";
import type { ClientProfile } from "@/data/clients";
import type { ProjectFull } from "@/data/projects";
import { demoChatsKey, demoFilesKey, type DemoChats, type DemoFiles, type DemoMsg } from "@/data/demo/story";
import { portalPermissions } from "@/data/clients";
import { mediaMimes, MAX_BYTES } from "./attachments";
import { playSound } from "./chime";
import type { ClientView } from "./client-view";
import { blobUrl, dropBlob, saveBlob } from "./demo-blobs";
import type { ChatCommand, LiveMessage } from "./live-chat";
import { MAX_FILE_BYTES, type FileKind, type PortalFile, type ProjectFilesState } from "./project-files";
import { projectsStore } from "./session";
import { persisted } from "./store";

export const demoChats = persisted<DemoChats>(demoChatsKey, {}, { shared: true });
export const demoFiles = persisted<DemoFiles>(demoFilesKey, {}, { shared: true });

/* ---------- which client /demo/client is showing ---------- */
const VIEWER = "verdant-demo-client:v1";
let viewer = "asha";
const viewerSubs = new Set<() => void>();
export const demoViewer = {
  get: () => viewer,
  set(id: string) { viewer = id; try { localStorage.setItem(VIEWER, id); } catch { /* private mode */ } viewerSubs.forEach((f) => f()); },
  /** `?as=<client id>` (the studio's "Open their portal"), else whoever was open last. */
  start() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(VIEWER); } catch { /* private mode */ }
    this.set(new URLSearchParams(window.location.search).get("as") || saved || "asha");
  },
  use: () => useSyncExternalStore((f) => { viewerSubs.add(f); return () => viewerSubs.delete(f); }, () => viewer, () => "asha"),
};
export const demoPortalUrl = (clientId: string) => `/demo/client?as=${encodeURIComponent(clientId)}`;

/* ---------- conversations ---------- */
const box = (all: DemoChats, id: string) => all[id] ?? { msgs: [], seen: {} };
const edit = (id: string, f: (b: DemoChats[string]) => DemoChats[string]) => demoChats.set((all) => ({ ...all, [id]: f(box(all, id)) }));

/** Adds a message from one side. A file is kept in this browser and opens on both sides. */
export async function demoSend(clientId: string, portal: boolean, m: { id?: string; text: string; kind?: ChatKind; file?: File }): Promise<string> {
  const id = m.id ?? crypto.randomUUID();
  if (m.file) await saveBlob(id, m.file);
  const msg: DemoMsg = {
    id, client: portal, sent: new Date().toISOString(), kind: m.kind ?? "normal", text: m.text,
    ...(m.file ? { file: { name: m.file.name, size: m.file.size, mime: m.file.type } } : {}),
  };
  edit(clientId, (b) => ({ ...b, msgs: [...b.msgs, msg] }));
  playSound("message-sent");
  return id;
}

export const demoSeen = (clientId: string, side: "studio" | "client") => {
  const last = box(demoChats.get(), clientId).msgs.at(-1)?.sent;
  if (last && box(demoChats.get(), clientId).seen[side] !== last) edit(clientId, (b) => ({ ...b, seen: { ...b.seen, [side]: last } }));
};
export const demoPin = (clientId: string, pinned: boolean) => edit(clientId, (b) => ({ ...b, pinned }));

const kindOf = (mime: string) => (!mediaMimes.includes(mime) ? "file" as const : mime.startsWith("video/") ? "video" as const : "image" as const);

export function demoMessages(all: DemoChats, id: string, portal: boolean, urls: Record<string, string> = {}): LiveMessage[] {
  let round = 0;
  return box(all, id).msgs.map((m) => {
    const url = m.file?.src ?? urls[m.id];
    return {
      id: m.id, seq: Date.parse(m.sent), mine: m.client === portal, client: m.client, sent: m.sent, kind: m.kind, text: m.text, done: !!m.done,
      ...(m.kind === "revision" ? { round: ++round } : {}), ...(m.amount !== undefined ? { amount: m.amount } : {}),
      ...(m.file && url ? { url, attachment: { name: m.file.name, size: m.file.size, type: kindOf(m.file.mime) } } : {}),
    };
  });
}
export const demoUnread = (all: DemoChats, id: string, side: "studio" | "client") => {
  const b = box(all, id);
  return b.msgs.filter((m) => m.client === (side === "studio") && m.sent > (b.seen[side] ?? "")).length;
};

/** Conversations with something the studio hasn't read, for its notifications. */
export const demoThreads = (all: DemoChats) => Object.keys(all).flatMap((clientId) => {
  const unread = demoUnread(all, clientId, "studio");
  const last = box(all, clientId).msgs.filter((m) => m.client).at(-1);
  return unread && last ? [{ clientId, unread, at: last.sent, kind: last.kind }] : [];
});

/** The same shape as the live conversation (lib/live-chat.ts), for a client's sample chat. */
export function useDemoChat(id: string | null, portal: boolean) {
  const all = demoChats.use();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const msgs = id ? box(all, id).msgs : null;
  useEffect(() => {
    let on = true;
    for (const m of msgs ?? []) if (m.file && !m.file.src && !urls[m.id]) void blobUrl(m.id).then((u) => { if (on && u) setUrls((x) => ({ ...x, [m.id]: u })); });
    return () => { on = false; };
  }, [msgs, urls]);
  const last = msgs?.at(-1)?.id;
  // The client's side reads what's on screen; the studio's Chats marks its own.
  useEffect(() => { if (id && portal && last) demoSeen(id, "client"); }, [id, portal, last]);
  const messages = useMemo(() => (id ? demoMessages(all, id, portal, urls) : []), [all, id, portal, urls]);
  const run = useCallback(async (cmd: ChatCommand) => {
    if (!id) return;
    if (cmd.op === "send") { await demoSend(id, portal, { id: cmd.id, text: cmd.text, kind: cmd.kind }); return; }
    if (cmd.op === "edit") edit(id, (b) => ({ ...b, msgs: b.msgs.map((m) => (m.id === cmd.id ? { ...m, text: cmd.text } : m)) }));
    if (cmd.op === "delete") { edit(id, (b) => ({ ...b, msgs: b.msgs.filter((m) => m.id !== cmd.id) })); void dropBlob(cmd.id); playSound("delete"); }
    if (cmd.op === "resolve") edit(id, (b) => ({ ...b, msgs: b.msgs.map((m) => (m.id === cmd.id ? { ...m, done: cmd.done } : m)) }));
  }, [id, portal]);
  return {
    upload: id ? async (file: File, progress: (percent: number) => void) => {
      if (file.size > MAX_BYTES) throw Error("That file is over 25 MB.");
      await demoSend(id, portal, { text: file.name, file });
      progress(100);
    } : undefined,
    retry: null, messages, loading: false, error: "", older: null,
    run: id ? run : undefined,
    send: (text: string, kind: ChatKind = "normal") => (id ? run({ op: "send", id: crypto.randomUUID(), text, kind }) : undefined),
  };
}

/* ---------- project files ---------- */
type Result<T> = { ok: true; data: T } | { ok: false; message: string };
const gone = { ok: false as const, message: "This file isn't in this browser any more." };
const shelf = (projectId: string) => demoFiles.get()[projectId] ?? { shared: true, files: [] };
const state = (projectId: string): ProjectFilesState => ({ ...shelf(projectId), canEdit: true, me: "owner" });
const change = (projectId: string, f: (s: DemoFiles[string]) => DemoFiles[string]) => {
  demoFiles.set((all) => ({ ...all, [projectId]: f(all[projectId] ?? { shared: true, files: [] }) }));
};

type FileCmd = { op: "list" } | { op: "status"; id: string; status: "private" | "shared" | "review" } | { op: "remove"; id: string } | { op: "portal"; shared: boolean };
export function demoProjectFiles(projectId: string, cmd: FileCmd): Result<ProjectFilesState> {
  if (cmd.op === "portal") change(projectId, (s) => ({ ...s, shared: cmd.shared }));
  if (cmd.op === "status") change(projectId, (s) => ({ ...s, files: s.files.map((f) => (f.id === cmd.id ? { ...f, status: cmd.status, note: null, decidedAt: null } : f)) }));
  if (cmd.op === "remove") { change(projectId, (s) => ({ ...s, files: s.files.filter((f) => f.id !== cmd.id) })); void dropBlob(cmd.id); }
  return { ok: true, data: state(projectId) };
}

export async function demoUpload(projectId: string, file: File, kind: FileKind, status: "private" | "shared" | "review"): Promise<Result<ProjectFilesState>> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: `${file.name} is over 50 MB.` };
  const id = crypto.randomUUID();
  try { await saveBlob(id, file); } catch { return { ok: false, message: "This browser is out of space for sample files." }; }
  change(projectId, (s) => ({ ...s, files: [{ id, name: file.name, size: file.size, mime: file.type, kind, status, note: null, uploadedBy: "owner", uploader: "Arjun Mehta", createdAt: new Date().toISOString(), decidedAt: null }, ...s.files] }));
  return { ok: true, data: state(projectId) };
}

export async function demoFileLink(fileId: string): Promise<Result<string>> {
  const f = Object.values(demoFiles.get()).flatMap((s) => s.files).find((x) => x.id === fileId);
  const url = f?.src ?? (f ? await blobUrl(f.id) : null);
  return url ? { ok: true, data: url } : gone;
}

/** The files a client sees: shared ones, in projects shown in their portal. */
export function demoPortalFiles(clientId: string): PortalFile[] {
  return projectsStore.get().filter((p) => p.clientId === clientId && !p.archived && shelf(p.id).shared)
    .flatMap((p) => shelf(p.id).files.flatMap((f) => {
      const { status } = f;
      return status === "private" ? [] : [{ id: f.id, projectId: p.id, project: p.name, name: f.name, size: f.size, mime: f.mime, kind: f.kind, status, note: f.note, createdAt: f.createdAt, decidedAt: f.decidedAt }];
    })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function demoAnswer(clientId: string, fileId: string, op: "approve" | "changes", note: string): Result<PortalFile[]> {
  const f = demoPortalFiles(clientId).find((x) => x.id === fileId);
  if (f?.status !== "review") return { ok: false, message: "This file isn't waiting for your answer any more." };
  change(f.projectId, (s) => ({ ...s, files: s.files.map((x) => (x.id === fileId ? { ...x, status: op === "approve" ? "approved" as const : "changes" as const, note: op === "changes" ? note : null, decidedAt: new Date().toISOString() } : x)) }));
  return { ok: true, data: demoPortalFiles(clientId) };
}

/* ---------- the portal of any client in the demo ---------- */
/** "2 Nov" (how the older sample projects keep their dates) → an ISO day. */
const isoDay = (iso: string | undefined, label: string, after?: string | null) => {
  if (iso) return iso;
  const t = Date.parse(`${label} 2026 UTC`);
  if (Number.isNaN(t)) return null;
  const day = new Date(t).toISOString().slice(0, 10);
  return after && day < after ? `2027${day.slice(4)}` : day;
};

export function demoClientView(c: ClientProfile, projects: ProjectFull[], files: DemoFiles, leadName: (id: string | null) => string | null): ClientView {
  return {
    studio: "Arjun Studio",
    brand: { name: "Arjun Studio", logo: "/demo/studio-logo.svg" },
    permissions: c.portal?.permissions ?? portalPermissions.map((p) => p.id),
    client: { id: c.id, name: c.name, company: c.company, email: c.portal?.email || c.email },
    projects: projects.filter((p) => p.clientId === c.id && !p.archived && (files[p.id]?.shared ?? true)).map((p) => {
      const startDate = isoDay(p.startDate, p.start);
      return {
        id: p.id, name: p.name, type: p.type, status: p.status, stage: p.stage, progress: p.progress,
        ...(p.stageDetails ? { stageDetails: p.stageDetails } : {}),
        startDate, dueDate: isoDay(p.dueDate, p.due, startDate), createdAt: startDate ?? "",
        deliverables: p.deliverables, revisions: p.commitments.revisions, revisionsUsed: p.commitments.revisionsUsed, lead: leadName(p.lead),
        requirements: p.requirements.map(({ text, done }) => ({ text, done })),
        quote: p.quote, milestones: p.milestones, paymentTerms: p.paymentTerms,
      };
    }),
  };
}
