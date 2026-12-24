// The paper trail as an app-wide store, plus the actions every screen uses.
// Shared between the studio and the demo client account (see shareScope in DemoPortal), and
// synced across tabs, so a contract signed in the client portal shows up in the studio at once.
import { useSyncExternalStore } from "react";
import {
  afterClientSigned, claimPaid, confirmClaim, declineDoc, dismissClaim, duplicateDoc, shareDoc, editDoc, emptyPipeline, markSigned, nudgeDoc, payDoc, proposalFromLead, requestChanges, linkInvoice, tagProject, sendDoc, signDoc, updateLead, viewDoc, voidDoc, createDoc,
  totals, type DocDraft, type NextAction, type PDoc, type PayVia, type Pipeline,
} from "@/data/pipeline";
import type { Lead } from "@/data/leads";
import { persisted, usesServerData } from "./store";
import { businessStore, clientsStore, methodsStore, storeKeys } from "./session";
import { markMilestonePaid } from "./data-actions";
import { GST_RATE } from "@/data/business";

export const pipelineStore = persisted<Pipeline>(storeKeys.pipeline, emptyPipeline, { shared: true });
export const usePipeline = () => pipelineStore.use();
const now = () => new Date().toISOString();
/** GST for a new document that doesn't say: only studios that charge GST add it (Settings → Business). */
const usualGst = () => (businessStore.get().gst ? GST_RATE : 0);
const apply = (fn: (p: Pipeline) => Pipeline) => pipelineStore.set(fn);

/** A clock that ticks once a minute, for "2m ago" labels and overdue checks. */
let clock = new Date().toISOString();
const clockSubs = new Set<() => void>();
if (typeof window !== "undefined") setInterval(() => { clock = new Date().toISOString(); clockSubs.forEach((f) => f()); }, 60_000);
export const useNow = () => useSyncExternalStore((f) => { clockSubs.add(f); return () => clockSubs.delete(f); }, () => clock, () => clock);

function deliveryProblem(d: PDoc) {
  if (d.kind === "invoice" && totals(d).total <= 0) return "Add a positive invoice amount first";
  const known = d.clientId || (!usesServerData() && clientsStore.get().some((c) => c.company.trim().toLowerCase() === d.client.trim().toLowerCase()));
  if (!known) return d.leadId ? `Add ${d.contact.split(" ")[0]} as a client first, so they can open it` : "Choose a portal recipient first";
  if (!usesServerData()) return "";
  const client = clientsStore.get().find((c) => c.id === d.clientId);
  const permission = d.kind === "invoice" || d.kind === "receipt" ? "payments" : "documents";
  if (!client?.portal?.enabled || !client.portal.permissions.includes(permission))
    return `Enable ${permission} in Clients → Portal for ${d.client}`;
  return "";
}

/** Check the entire pack first and save its documents in one revision-checked batch. */
export function publishDocuments(ids: string[]) {
  const p = pipelineStore.get();
  for (const id of ids) {
    const d = p.docs.find((x) => x.id === id);
    if (!d || (d.stage !== "draft" && d.stage !== "changes")) return;
    if (d.kind === "invoice" && !methodsStore.get().some((m) => m.kind !== "card" && (!d.payTo?.length || d.payTo.includes(m.id)))) {
      docOpener.open(id);
      toast.show("Choose how the client can pay first");
      return;
    }
    const problem = deliveryProblem(d);
    if (problem) { docOpener.open(id); toast.show(problem); return; }
  }
  if (!ids.length) return;
  const at = now();
  apply((trail) => ids.reduce((next, id) => sendDoc(next, id, at), trail));
  toast.show(usesServerData() ? "Saving to the client portal…" : "Sent to the client's portal");
}

/** After an invoice is paid: the project payment it asked for is paid too. */
function settle(id: string) {
  const d = pipelineStore.get().docs.find((x) => x.id === id);
  if (d?.stage === "paid" && d.projectId && d.milestoneId) void markMilestonePaid(d.projectId, d.milestoneId);
}

export const pipe = {
  deleteLead: (id:string) => apply(p=>({...p,leads:p.leads.filter(l=>l.id!==id)})),
  /** Puts a deleted lead back where it was (Undo). */
  restoreLead: (l: Lead, at: number) => apply((p) => (p.leads.some((x) => x.id === l.id) ? p : { ...p, leads: at < 0 ? [l, ...p.leads] : [...p.leads.slice(0, at), l, ...p.leads.slice(at)] })),
  addLead: (l: Lead) => apply((p) => ({ ...p, leads: [{ ...l, addedAt: l.addedAt ?? new Date().toISOString() }, ...p.leads] })),
  saveLead: (l: Lead) => apply((p) => updateLead(p, l.id, l)),
  draftProposal(leadId: string): PDoc | null {
    let made: PDoc | null = null;
    apply((p) => { const [next, d] = proposalFromLead(p, leadId, now(), usualGst()); made = d; return next; });
    return made;
  },
  create(draft: DocDraft, who: "you" | "lee" = "you"): PDoc {
    let made: PDoc | null = null;
    apply((p) => { const [next, d] = createDoc(p, { ...draft, gstRate: draft.gstRate ?? (draft.kind === "nda" ? 0 : usualGst()) }, now(), who); made = d; return next; });
    return made!;
  },
  edit: (id: string, patch: Parameters<typeof editDoc>[2]) => apply((p) => editDoc(p, id, patch)),
  view: (id: string) => apply((p) => viewDoc(p, id, now())),
  remind(ids: string[], note?: string): string {
    const docs = pipelineStore.get().docs.filter((d) => ids.includes(d.id) && (d.stage === "sent" || d.stage === "viewed") && !d.claim);
    const ready = docs.filter((d) => !deliveryProblem(d));
    if (!ready.length) return docs.length ? deliveryProblem(docs[0]!) : "Nothing to remind them about";
    const at = now();
    apply((p) => ready.reduce((next, d) => nudgeDoc(next, d.id, at, note), p));
    const skipped = docs.length - ready.length;
    return `${ready.length} portal reminder${ready.length === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped, check portal access` : ""}`;
  },
  sign: (id: string, name: string) => apply((p) => signDoc(p, id, name, now())),
  markSigned: (id: string) => apply((p) => markSigned(p, id, now())),
  changes: (id: string, note: string) => apply((p) => requestChanges(p, id, note, now())),
  decline: (id: string, reason: string) => apply((p) => declineDoc(p, id, reason, now())),
  pay: (id: string, via: PayVia, who: "client" | "you" = "client") => { apply((p) => payDoc(p, id, via, now(), who)); settle(id); },
  void: (id: string) => apply((p) => voidDoc(p, id, now())),
  claimPaid: (id: string, claim: Parameters<typeof claimPaid>[2]) => apply((p) => claimPaid(p, id, claim, now())),
  afterClientSigned: (id: string) => apply((p) => afterClientSigned(p, id, now())),
  confirmClaim: (id: string) => { apply((p) => confirmClaim(p, id, now())); settle(id); },
  linkInvoice: (id: string, projectId: string, milestoneId: string) => { apply((p) => linkInvoice(p, id, projectId, milestoneId)); settle(id); },
  tagProject: (ids: string[], projectId: string) => apply((p) => tagProject(p, ids, projectId)),
  dismissClaim: (id: string) => apply((p) => dismissClaim(p, id, now())),
  share: (id: string, clientId: string) => apply((p) => shareDoc(p, id, clientId, now())),
  duplicate(id: string): PDoc | null {
    let made: PDoc | null = null;
    apply((p) => { const [next, d] = duplicateDoc(p, id, now()); made = d; return next; });
    return made;
  },
};

/* ---------- one global "open this document" request, so any screen can show any document ---------- */
let openDoc: string | null = null;
const openSubs = new Set<() => void>();
export const docOpener = {
  open(id: string) { openDoc = id; openSubs.forEach((f) => f()); },
  close() { openDoc = null; openSubs.forEach((f) => f()); },
  use: () => useSyncExternalStore((f) => { openSubs.add(f); return () => openSubs.delete(f); }, () => openDoc, () => null),
};

/* ---------- a toast any screen (or the notch) can raise ---------- */
let toastMsg: { amount?: number; text: string; undo?: () => void; key: number } | null = null;
const toastSubs = new Set<() => void>();
export const toast = {
  show(text: string, undo?: () => void, amount?: number) { toastMsg = { text, ...(amount !== undefined && { amount }), key: Date.now(), ...(undo ? { undo } : {}) }; toastSubs.forEach((f) => f()); },
  clear() { toastMsg = null; toastSubs.forEach((f) => f()); },
  use: () => useSyncExternalStore((f) => { toastSubs.add(f); return () => toastSubs.delete(f); }, () => toastMsg, () => null),
};

/** Runs one of the autopilot's suggestions. Returns what to tell the person, and an undo when there is one. */
export function runAction(a: NextAction, go: (sheet: string) => void) {
  const before = pipelineStore.get();
  const undo = () => pipelineStore.set(before);
  const r = a.run;
  switch (r.type) {
    case "send": go("documents"); docOpener.open(r.id); return;
    case "sendPack": publishDocuments(r.ids); return;
    case "nudge": toast.show(pipe.remind([r.id]), undo); return;
    case "nudgeAll": toast.show(pipe.remind(r.ids), undo); return;
    case "open": go("documents"); docOpener.open(r.id); return;
    case "draftProposal": { const d = pipe.draftProposal(r.leadId); if (d) { go("documents"); docOpener.open(d.id); toast.show("Lee drafted the proposal. Check it and send", undo); } return; }
    case "startProject": void import("./project-start").then((m) => { m.prefillProject(r.proposalId); go("projects"); }); return;
    case "openLead": leadOpener.open(r.leadId); go("leads"); return;
  }
}

/* ---------- open a lead from anywhere ---------- */
let openLead: string | null = null;
const leadSubs = new Set<() => void>();
export const leadOpener = {
  open(id: string) { openLead = id; leadSubs.forEach((f) => f()); },
  take() { const id = openLead; openLead = null; return id; },
  use: () => useSyncExternalStore((f) => { leadSubs.add(f); return () => leadSubs.delete(f); }, () => openLead, () => null),
};
