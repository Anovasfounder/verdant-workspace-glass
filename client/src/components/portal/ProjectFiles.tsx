"use client";

// A project's Files tab on a real workspace: files in storage (Supabase), who sees each one, the
// client's answers, and whether the project shows in the client portal at all.
import { removeWithUndo } from "./UndoToast";
import { BlockSkeleton } from "./Skeleton";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { Check, Download, FileText, Loader2, MessageSquareText, UploadCloud } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { projectFileLink, projectFiles, saveFile, type FileCommand } from "@/lib/files-api";
import type { ProjectFile } from "@/data/projects";
import { dayMonth } from "@/lib/dates";
import { fileSize, previewable, statusText, studioStatuses, type ProjectFilesState, type StoredProjectFile } from "@/lib/project-files";
import { planToast, seePlans } from "@/lib/plan-limits";
import { planUsageAction } from "@/app/actions/project-files";
import { gbLabel, planOf } from "@/data/billing";
import { usesServerData } from "@/lib/store";
import { uploadProjectFile } from "@/lib/project-uploads";
import { Panel } from "./Forms";
import { Switch } from "./Widgets";
import { DeleteButton } from "./DeleteButton";

type Uploading = { key: string; name: string; share: number };

const tone: Record<StoredProjectFile["status"], string> = {
  private: "capsule", shared: "capsule", review: "tag tag-peach", approved: "capsule-done", changes: "tag tag-lilac",
};

export function ProjectFilesLive({ projectId, listed }: { projectId: string; listed: ProjectFile[] }) {
  const [state, setState] = useState<ProjectFilesState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<Uploading[]>([]);
  // Files deleted but still under the Undo toast: hidden here, removed on the server once it goes.
  const [hidden, setHidden] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const [room, refreshRoom] = useStorageRoom();

  const run = useCallback(async (cmd?: FileCommand) => {
    const r = await projectFiles(projectId, cmd);
    if (r.ok) { setState(r.data); setError(null); } else if (cmd) toast.error(r.message); else setError(r.message);
    return r.ok;
  }, [projectId]);
  useEffect(() => { void run(); }, [run]);

  const add = async (files: FileList | null) => {
    for (const file of [...(files ?? [])]) {
      const key = crypto.randomUUID();
      setUploading((u) => [...u, { key, name: file.name, share: 0 }]);
      const r = await uploadProjectFile(projectId, file, { onProgress: (share) => setUploading((u) => u.map((x) => (x.key === key ? { ...x, share } : x))) });
      setUploading((u) => u.filter((x) => x.key !== key));
      if (r.ok) setState(r.data); else if (r.plan) planToast(r.message); else toast.error(r.message);
    }
    refreshRoom();
  };
  const remove = (f: StoredProjectFile) => void removeWithUndo({
    title: `Delete ${f.name}?`, body: f.status === "private" ? undefined : "The client won't see it any more.", confirm: "Delete file", done: `${f.name} deleted`,
    remove: () => setHidden((h) => [...h, f.id]),
    undo: () => setHidden((h) => h.filter((x) => x !== f.id)),
    commit: async () => { await run({ op: "remove", id: f.id }); setHidden((h) => h.filter((x) => x !== f.id)); refreshRoom(); },
  });
  const open = async (f: StoredProjectFile) => {
    const r = await projectFileLink(projectId, f.id, previewable(f.mime));
    if (!r.ok) return void toast.error(r.message);
    if (previewable(f.mime) || /^https:/.test(r.data)) window.open(r.data, "_blank", "noopener,noreferrer");
    else saveFile(r.data, f.name);
  };

  if (error) return <p className="type-footnote text-muted-foreground">{error}</p>;
  if (!state) return <BlockSkeleton rows={3} label="Loading files" />;
  const files = state.files.filter((f) => !hidden.includes(f.id));
  const waiting = files.filter((f) => f.status === "review").length;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-foreground/[0.035] px-4 py-3">
        <span><span className="type-subhead block font-medium">Share in the client portal</span>
          <span className="type-footnote block text-muted-foreground">{state.shared ? "The client sees this project and the files you share" : "Hidden from the client, files included"}</span></span>
        {state.canEdit && <Switch on={state.shared} onChange={(v) => void run({ op: "portal", shared: v })} label="Share in client portal" />}
      </div>

      <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}
        className="flex w-full flex-col items-center gap-2 rounded-[10px] border-2 border-dashed border-foreground/15 py-6 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground">
        <UploadCloud className="h-6 w-6" /><span className="type-subhead font-medium">Drop files or browse</span><span className="type-footnote">Up to 50 MB each. New files are private until you share them.</span>
      </button>
      <input ref={input} type="file" multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />

      {room && <StorageRoom {...room} />}

      {(uploading.length > 0 || files.length > 0) && (
        <Panel title="Files" right={waiting ? <span className="tag tag-peach type-footnote rounded-full px-2.5 py-1 font-medium">{waiting} waiting for the client</span> : undefined}>
          <ul className="space-y-2">
            {uploading.map((u) => (
              <li key={u.key} className="capsule flex items-center gap-3 rounded-[18px] px-3 py-2.5">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                <span className="type-subhead min-w-0 flex-1 truncate">{u.name}</span>
                <span className="type-footnote tabular-nums text-muted-foreground">{Math.round(u.share * 100)}%</span>
              </li>
            ))}
            {files.map((f) => {
              const mayRemove = state.canEdit || (!!state.me && f.uploadedBy === state.me);
              const answered = f.status === "approved" || f.status === "changes";
              return (
                <li key={f.id} className="capsule rounded-[18px] px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <GlossIcon name="documents" className="!h-10 !w-10" />
                    <div className="min-w-0 flex-1">
                      <p className="type-subhead truncate font-medium">{f.name}</p>
                      <p className="type-footnote truncate text-muted-foreground"><span className="capitalize">{f.kind}</span> · {fileSize(f.size)}{f.uploader ? ` · ${f.uploader.split(" ")[0]}` : ""} · {dayMonth(f.createdAt.slice(0, 10))}</p>
                    </div>
                    <button type="button" aria-label={`Download ${f.name}`} onClick={() => void open(f)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"><Download className="h-4 w-4" /></button>
                    {mayRemove && <DeleteButton iconOnly aria-label={`Delete ${f.name}`} onClick={() => remove(f)} />}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
                    <span className={`${tone[f.status]} type-footnote flex items-center gap-1 rounded-full px-2.5 py-1 font-medium`}>{f.status === "approved" && <Check className="h-3 w-3" strokeWidth={3} />}{statusText[f.status]}{answered && f.decidedAt ? ` · ${dayMonth(f.decidedAt.slice(0, 10))}` : ""}</span>
                    <select value={answered ? "" : f.status} onChange={(e) => void run({ op: "status", id: f.id, status: e.target.value as "private" | "shared" | "review" })} aria-label={`Who sees ${f.name}`}
                      className="type-footnote h-8 rounded-full bg-transparent px-2 font-medium text-muted-foreground outline-none shadow-[inset_0_0_0_1px_var(--hairline)] hover:text-foreground">
                      {answered && <option value="" disabled>{f.status === "changes" ? "Send again…" : "Change…"}</option>}
                      {studioStatuses.map((s) => <option key={s.id} value={s.id}>{s.label}: {s.hint}</option>)}
                    </select>
                  </div>
                  {f.status === "changes" && f.note && <p className="type-footnote mt-2 flex gap-2 pl-12 text-foreground/80"><MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />“{f.note}”</p>}
                </li>
              );
            })}
          </ul>
          {!state.shared && files.some((f) => f.status !== "private") && <p className="type-footnote mt-3 text-muted-foreground">This project is hidden from the portal, so the client can't see shared files yet.</p>}
        </Panel>
      )}
      {!uploading.length && !files.length && <p className="type-footnote text-muted-foreground">No files yet. Upload briefs, designs or deliveries here, then share them or ask the client to approve.</p>}

      {listed.length > 0 && (
        <Panel title="Listed without a file">
          <ul className="space-y-1.5">{listed.map((f) => <li key={f.id} className="type-subhead flex items-center gap-2.5 text-muted-foreground"><FileText className="h-4 w-4" />{f.name}</li>)}</ul>
          <p className="type-footnote mt-2 text-muted-foreground">Only the names were saved for these. Upload the files above to keep them with the project.</p>
        </Panel>
      )}
    </div>
  );
}

type Room = { used: number; plan: string };

/** How much of the plan's storage the whole workspace uses, read again after each upload or delete. */
function useStorageRoom() {
  const [room, setRoom] = useState<Room | null>(null);
  const refresh = useCallback(() => {
    if (usesServerData()) void planUsageAction().then((u) => u && setRoom({ used: u.storage, plan: u.plan }), () => {});
  }, []);
  useEffect(refresh, [refresh]);
  return [room, refresh] as const;
}

function StorageRoom({ used, plan }: Room) {
  const { name, limits: { storageGb } } = planOf(plan);
  const share = Math.min(1, used / (storageGb * 1e9));
  const low = share >= 0.8;
  return (
    <div>
      <div className="type-footnote flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-muted-foreground">Workspace storage</span>
        <span className="font-medium tabular-nums">{fileSize(used)} of {gbLabel(storageGb)}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]"><div className={`h-full rounded-full transition-[width] duration-500 ${low ? "bg-destructive" : "bg-ink"}`} style={{ width: `${share * 100}%` }} /></div>
      {low && <p className="type-footnote mt-2 text-muted-foreground">{share >= 1 ? `${name}'s storage is full, so new files won't save.` : "Almost full."} Delete files you don't need, or <button type="button" onClick={seePlans} className="font-medium text-foreground underline underline-offset-4">see plans</button>.</p>}
    </div>
  );
}
