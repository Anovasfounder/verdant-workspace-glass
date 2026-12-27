"use client";

// Every project payment has its invoice waiting as a draft, projects made before this existed
// included. Runs once a page load, for the owner or an admin (one person, so two browsers don't
// both make the same invoice). Drafts only: nothing is sent.
import { useEffect } from "react";
import { toast } from "sonner";
import { missingStarterPapers, paymentInvoices, projectDocs } from "@/data/project-docs";
import { forgetSetup, setupNotes } from "@/lib/project-setup";
import { clientsStore, projectsStore, useSession } from "@/lib/session";
import { pipe, pipelineStore } from "@/lib/pipeline-store";
import { useAccess } from "./Workspace";

const LOCK = "ql-payment-invoices";

export function PaymentInvoiceFill() {
  const { actor, can } = useAccess();
  const allowed = !!actor && (actor.role === "owner" || actor.role === "admin") && can("documents");
  useEffect(() => {
    if (!allowed) return;
    // Another tab of this browser just did it.
    const last = Number(localStorage.getItem(LOCK) ?? 0);
    if (Date.now() - last < 60_000) return;
    localStorage.setItem(LOCK, String(Date.now()));
    const now = new Date().toISOString();
    const clients = clientsStore.get();
    let made = 0;
    for (const p of projectsStore.get()) {
      if (p.archived || p.status === "completed") continue;
      const contact = clients.find((c) => c.id === p.clientId)?.name ?? p.client;
      const { drafts, links } = paymentInvoices(p, pipelineStore.get().docs, contact, now);
      for (const l of links) pipe.linkInvoice(l.id, p.id, l.milestoneId);
      for (const d of drafts) { pipe.create(d, "lee"); made++; }
    }
    if (made) toast.success(`${made} invoice${made === 1 ? "" : "s"} drafted from your projects' payment splits`, { description: "Find them in each project's Documents tab. Nothing was sent." });
  }, [allowed]);
  return null;
}

/**
 * Finishes a New project setup whose papers never saved (lib/project-setup.ts): the proposal and
 * contract it should have, or the signed deal's papers tagged to it. Only in the browser that made
 * the project, for the account that made it, and only what is still missing, so nothing is made
 * twice. Invoices are left to PaymentInvoiceFill. Drafts only: nothing is sent.
 */
export function ProjectSetupResume() {
  const { can } = useAccess();
  const account = useSession()?.accountId;
  const allowed = !!account && can("documents");
  useEffect(() => {
    if (!allowed || !account) return;
    const now = new Date().toISOString();
    const projects = projectsStore.get(), clients = clientsStore.get();
    let made = 0;
    for (const note of setupNotes(account)) {
      // Made during this page load: its drafts are still on their way to the server.
      if (note.at >= performance.timeOrigin) continue;
      const p = projects.find((x) => x.id === note.project);
      if (!p) { if (Date.now() - note.at > 24 * 60 * 60 * 1000) forgetSetup(note.project); continue; }
      const docs = pipelineStore.get().docs;
      if (note.from) {
        const loose = projectDocs(docs, p, note.from).filter((d) => d.projectId !== p.id).map((d) => d.id);
        if (loose.length) { pipe.tagProject(loose, p.id); continue; }
      } else {
        const contact = clients.find((c) => c.id === p.clientId)?.name ?? p.client;
        const drafts = missingStarterPapers(p, docs, contact, now);
        if (drafts.length) { for (const d of drafts) { pipe.create(d, "lee"); made++; } continue; }
      }
      // Everything is there (and saved, since it came back from the server on this load).
      forgetSetup(note.project);
    }
    if (made) toast.success(`Finished setting up a project: ${made} paper${made === 1 ? "" : "s"} drafted`, { description: "They didn't save last time. Find them in the project's Documents tab. Nothing was sent." });
  }, [allowed, account]);
  return null;
}
