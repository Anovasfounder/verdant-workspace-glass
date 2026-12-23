// The browser's half of a project file upload: ask for a signed link, PUT the file straight to
// storage (with progress), then let the server check it and save it to the project.
import { finishProjectUploadAction, prepareProjectUploadAction } from "@/app/actions/project-files";
import { demoUpload } from "./demo-live";
import { isDemo } from "./store";
import { guessKind, MAX_FILE_BYTES, type FileKind, type ProjectFilesState } from "./project-files";

export type UploadResult = { ok: true; data: ProjectFilesState } | { ok: false; message: string; plan?: true };

function put(url: string, file: File, onProgress?: (share: number) => void) {
  return new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = xhr.onabort = () => resolve(false);
    xhr.send(file);
  });
}

export async function uploadProjectFile(
  projectId: string, file: File,
  opts: { kind?: FileKind; status?: "private" | "shared" | "review"; onProgress?: (share: number) => void } = {},
): Promise<UploadResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: `${file.name} is over 50 MB.` };
  if (!file.size) return { ok: false, message: `${file.name} is empty.` };
  const name = file.name.replace(/[\\/\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "_").slice(0, 240);
  if (isDemo()) return demoUpload(projectId, file, opts.kind ?? guessKind(name), opts.status ?? "private");
  const prep = await prepareProjectUploadAction(projectId, { name, size: file.size });
  if (!prep.ok) return prep;
  if (!(await put(prep.data.url, file, opts.onProgress))) return { ok: false, message: `${file.name} didn't upload. Check your connection and try again.` };
  return finishProjectUploadAction(projectId, { id: prep.data.id, name, size: file.size, kind: opts.kind ?? guessKind(name), status: opts.status ?? "private" });
}
