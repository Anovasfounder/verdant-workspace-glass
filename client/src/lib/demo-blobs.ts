// Files attached on /demo, kept in this browser (IndexedDB) so they are still there after a reload.
import { mediaMimes } from "./attachments";

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open("quicklee-demo", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
const run = async <T,>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const r = work(db.transaction("files", mode).objectStore("files"));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } finally { db.close(); }
};

export const saveBlob = (id: string, file: Blob) => run("readwrite", (s) => s.put(file, id));
export const dropBlob = (id: string) => run("readwrite", (s) => s.delete(id)).catch(() => undefined);
const urls = new Map<string, string>();
/** Something an <img> or a download link can open. Sample files are part of the site and have their own address. */
export async function blobUrl(id: string): Promise<string | null> {
  const known = urls.get(id);
  if (known) return known;
  const file = (await run("readonly", (s) => s.get(id)).catch(() => null)) as Blob | null | undefined;
  if (!file) return null;
  // Only real media keeps its type: anything else downloads, it never opens as a page of this site.
  const url = URL.createObjectURL(mediaMimes.includes(file.type) ? file : new Blob([file], { type: "application/octet-stream" }));
  urls.set(id, url);
  return url;
}
