// This browser's chat key pairs, in IndexedDB. The private key is a non-extractable CryptoKey:
// the page can use it but nothing (not even this code) can read it out. One pair per scope:
// "studio" for a teammate's browser, "portal:<client id>" for a client's device.
import { newDeviceKey, type DeviceKey } from "./crypto";

const DB = "quicklee-chat-keys",
  STORE = "devices";
const memory = new Map<string, Promise<DeviceKey>>();

function idb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
function call<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest,
): Promise<T | undefined> {
  return new Promise((resolve) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => resolve(undefined);
  });
}

async function load(scope: string): Promise<DeviceKey> {
  const db = await idb();
  if (db) {
    const saved = await call<DeviceKey>(db, "readonly", (s) => s.get(scope));
    if (saved?.privateKey && typeof saved.publicKey === "string") return saved;
  }
  const fresh = await newDeviceKey();
  if (db) {
    await call(db, "readwrite", (s) => s.add(fresh, scope));
    // Two tabs may race to create one: keep whichever was saved first.
    const kept = await call<DeviceKey>(db, "readonly", (s) => s.get(scope));
    if (kept?.privateKey) return kept;
  }
  return fresh;
}

/** This browser's key pair for `scope`, made on first use. */
export function deviceKey(scope: string): Promise<DeviceKey> {
  let p = memory.get(scope);
  if (!p) {
    p = load(scope);
    p.catch(() => memory.delete(scope));
    memory.set(scope, p);
  }
  return p;
}
