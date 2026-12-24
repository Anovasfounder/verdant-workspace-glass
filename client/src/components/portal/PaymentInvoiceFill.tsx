"use client";

// Every project payment has its invoice waiting as a draft, projects made before this existed
// included. Runs once a page load, for the owner or an admin (one person, so two browsers don't
// both make the same invoice). Drafts only: nothing is sent.
import { useEffect } from "react";
import { toast } from "sonner";
import { paymentInvoices } from "@/data/project-docs";
import { clientsStore, projectsStore } from "@/lib/session";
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
