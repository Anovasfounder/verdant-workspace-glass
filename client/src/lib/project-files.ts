// Project files kept in object storage (see src/server/project-storage.ts and
// drizzle/0019_project_files.sql): what the studio and the client portal get back.
import type { ProjectFile } from "@/data/projects";

/** 50 MB a file: the most Supabase Storage takes on its free plan. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export type FileStatus = "private" | "shared" | "review" | "approved" | "changes";
export type FileKind = ProjectFile["kind"];
export const fileKinds: FileKind[] = ["proposal", "contract", "nda", "brief", "design", "other"];

export interface StoredProjectFile {
  id: string; name: string; size: number; mime: string; kind: FileKind; status: FileStatus;
  note: string | null; uploadedBy: string | null; uploader: string | null; createdAt: string; decidedAt: string | null;
}
/** The Files tab of a project: its files and whether the project shows in the client portal. */
export interface ProjectFilesState { shared: boolean; canEdit: boolean; me: string | null; files: StoredProjectFile[] }

/** A file as the client portal sees it. */
export interface PortalFile {
  id: string; projectId: string; project: string; name: string; size: number; mime: string; kind: FileKind;
  status: Exclude<FileStatus, "private">; note: string | null; createdAt: string; decidedAt: string | null;
}

/** What the studio can set; approved / changes are the client's answer. */
export const studioStatuses: { id: "private" | "shared" | "review"; label: string; hint: string }[] = [
  { id: "private", label: "Private", hint: "Only your team" },
  { id: "shared", label: "Shared", hint: "The client can download it" },
  { id: "review", label: "Ask to approve", hint: "The client approves it or asks for changes" },
];
export const statusText: Record<FileStatus, string> = {
  private: "Private", shared: "Shared with client", review: "Waiting for approval", approved: "Approved", changes: "Changes asked",
};

export const guessKind = (n: string): FileKind =>
  /contract|agreement/i.test(n) ? "contract" : /nda/i.test(n) ? "nda" : /proposal|quote/i.test(n) ? "proposal"
  : /brief/i.test(n) ? "brief" : /\.(fig|png|jpe?g|webp|gif|svg|sketch|psd|ai|xd|mp4|mov)$/i.test(n) ? "design" : "other";

/** Images a browser can show inline (never SVG: it can carry script). */
export const previewable = (mime: string) => /^image\/(png|jpeg|gif|webp|avif)$/.test(mime);

export const fileSize = (b: number) =>
  b <= 0 ? "0 KB" : b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;

/** Names storage and every browser accept: no slashes, control or bidi characters. */
export const FILE_NAME_RE = /^[^\\/\p{Cc}\u202a-\u202e\u2066-\u2069]{1,240}$/u;
