// A new project's papers (proposal, contract, invoices, or the signed deal's papers tagged) are made
// in the browser right after the project itself is saved. If saving them fails, or the tab closes
// first, the project would stay without them. The wizard notes each new project here, in this
// browser only, at the moment it drafts; a later page load checks the papers really exist and
// finishes the setup if they don't (`ProjectSetupResume`), then forgets the note.

const KEY = "ql-project-setup:v1";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export interface SetupNote {
  project: string;
  /** The account that made the project, so another account on this browser never picks it up. */
  account: string;
  /** The signed deal's proposal the project was made from, if any. */
  from?: string;
  at: number;
}

function read(): SetupNote[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((n): n is SetupNote => !!n && typeof n.project === "string" && typeof n.account === "string" && typeof n.at === "number") : [];
  } catch {
    return [];
  }
}

function write(notes: SetupNote[]) {
  try {
    if (notes.length) localStorage.setItem(KEY, JSON.stringify(notes.slice(-50)));
    else localStorage.removeItem(KEY);
  } catch { /* storage full or blocked: the papers were still drafted this time */ }
}

export function noteSetup(note: Omit<SetupNote, "at">, now = Date.now()) {
  write([...read().filter((n) => n.project !== note.project), { ...note, at: now }]);
}

/** This account's notes; drops ones older than a week. */
export function setupNotes(account: string, now = Date.now()): SetupNote[] {
  const all = read(), fresh = all.filter((n) => now - n.at < KEEP_MS);
  if (fresh.length !== all.length) write(fresh);
  return fresh.filter((n) => n.account === account);
}

export function forgetSetup(project: string) {
  write(read().filter((n) => n.project !== project));
}
