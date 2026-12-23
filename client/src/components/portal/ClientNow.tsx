"use client";

// The top of the client's overview: the studio's reminders, then one-tap shortcuts to the things
// a client comes here to do. Counts come from the same documents the portal shows.
import { motion } from "framer-motion";
import { Bell, CalendarDays, FolderKanban, MessageCircle, PenLine, Wallet } from "lucide-react";
import { clientAction, docsForClient, type PDoc } from "@/data/pipeline";
import { useWorkspaceData } from "@/data/workspace";
import { docOpener, usePipeline } from "@/lib/pipeline-store";
import { haptic, useSheet } from "./Sheet";
import { usePortalLive } from "./useMessages";

/** This client's open documents. A real portal only ever holds theirs; /demo shares the studio's. */
function useOpenDocs() {
  const trail = usePipeline();
  const company = useWorkspaceData().client.user.company;
  const portal = usePortalLive();
  const live = !!portal && !portal.demo;
  return (live ? trail.docs : docsForClient(trail, company)).filter((d) => (d.stage === "sent" || d.stage === "viewed") && !d.claim);
}

/** Opens a waiting document where it is read, signed or paid, and a file where it is approved. */
export function useOpenWaiting() {
  const { open } = useSheet();
  return (id: string) => {
    haptic();
    if (id.startsWith("file:")) { open("projects"); return; }
    docOpener.open(id);
    open("documents");
  };
}

export function ClientNow() {
  const live = usePortalLive();
  const { open } = useSheet();
  const openDoc = useOpenWaiting();
  const docs = useOpenDocs();
  const studio = useWorkspaceData().client.user.freelancer || "Your studio";
  const reminded = docs.filter((d) => d.reminder).sort((a, b) => b.reminder!.at.localeCompare(a.reminder!.at));
  const pay = docs.filter((d) => clientAction(d) === "pay");
  const sign = docs.filter((d) => clientAction(d) === "sign");
  const can = (permission: string) => !live || live.permissions.includes(permission);
  // One waiting document opens straight away; several open the list.
  const go = (list: PDoc[], sheet: string) => (list.length === 1 ? openDoc(list[0]!.id) : (docOpener.close(), open(sheet)));
  const shortcuts = [
    { label: "Pay", Icon: Wallet, count: pay.length, show: can("payments"), run: () => go(pay, "payments") },
    { label: "Sign", Icon: PenLine, count: sign.length, show: can("documents"), run: () => go(sign, "documents") },
    { label: "Message", Icon: MessageCircle, count: 0, show: can("messages"), run: () => open("messages") },
    { label: "My project", Icon: FolderKanban, count: 0, show: can("projects"), run: () => open("projects") },
    { label: "Meetings", Icon: CalendarDays, count: 0, show: true, run: () => open("meetings") },
  ].filter((s) => s.show);

  return (
    <div className="flex flex-col gap-3">
      {reminded.map((d) => (
        <motion.section key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} aria-label={`Reminder about ${d.number}`}
          className="glass flex flex-col gap-3 rounded-[28px] border border-primary/40 bg-glass-strong p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
          <span className="bg-success grid h-11 w-11 shrink-0 place-items-center rounded-full text-primary-foreground"><Bell className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="t-md font-semibold">{studio} sent you a reminder</p>
            <p className="t-sm text-muted-foreground">{d.title} · {d.number}</p>
            {d.reminder!.note && <p className="t-sm mt-1.5 whitespace-pre-line">{d.reminder!.note}</p>}
          </div>
          <button type="button" onClick={() => openDoc(d.id)} className="t-sm h-11 shrink-0 rounded-full bg-ink px-5 font-semibold text-ink-foreground">
            {clientAction(d) === "pay" ? "Pay now" : clientAction(d) === "sign" ? "Review and sign" : "Open"}
          </button>
        </motion.section>
      ))}
      <nav aria-label="Shortcuts" className="flex flex-wrap gap-2">
        {shortcuts.map((s) => (
          <button key={s.label} type="button" onClick={s.run} className="gloss-btn t-sm flex h-11 items-center gap-2 rounded-full px-4 font-medium">
            <s.Icon className="h-4 w-4 text-muted-foreground" />
            {s.label}
            {s.count > 0 && <span className="bg-success grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums text-primary-foreground">{s.count}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
