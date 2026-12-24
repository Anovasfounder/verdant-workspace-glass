"use client";

import { reduceMotion } from "@/lib/motion-pref";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceData, type NotchItem } from "@/data/workspace";
import { clientAction, docLabel, docsForClient, isOverdue, money, nextActions, totalOf, type NextAction } from "@/data/pipeline";
import { docOpener, runAction, useNow, usePipeline } from "@/lib/pipeline-store";
import { navigateSheet } from "@/lib/navigate-sheet";
import { usePortalBase } from "@/lib/portal-base";
import { projectsStore, useSession } from "@/lib/session";
import { Lee } from "@/components/brand/Brand";
import { DocHost, GlobalToast } from "./DocPaper";
import { haptic } from "./Sheet";

/** A client opens documents as a page inside Documents (ClientDocView), never as a popup. */
function ClientDocRoute({ sheet, go }: { sheet: string | null; go: (id: string) => void }) {
  const id = docOpener.use();
  const last = useRef(sheet);
  useEffect(() => {
    const was = last.current;
    last.current = sheet;
    // Leaving Documents closes the open document, so it doesn't come back by surprise.
    if (was === "documents" && sheet !== "documents") { if (id) docOpener.close(); return; }
    if (id && sheet !== "documents") go("documents");
  }, [id, sheet, go]);
  return null;
}

type Item = NotchItem & { action?: NextAction };
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/**
 * The notch: Lee's autopilot. It works out what needs doing from the paperwork (send the
 * onboarding pack, chase a late invoice, follow up on a proposal opened three times) and does
 * it in one tap, with Undo. Between actions it shows live numbers for the page or sheet.
 * It also hosts the document viewer and the app-wide toast, so every page can open a document.
 */
export function Notch() {
  const feeds = useWorkspaceData().notch;
  const data = useWorkspaceData();
  const session = useSession();
  const prefix = usePortalBase();
  const base = usePathname().slice(prefix.length) || "/";
  const sheet = useSearchParams().get("sheet");
  // /client (preview and /demo) and /portal (a client's device link) are the client's side.
  const isClient = base.startsWith("/client") || base === "/portal" || session?.kind === "client";
  const path = sheet ? `${base === "/" ? "" : base}/${sheet}` : base;
  const p = usePipeline();
  const now = useNow();
  const studio = isClient ? data.client.user.freelancer || "Your studio" : session?.workspace ?? "Your studio";
  const go = (id: string) => navigateSheet(id, { replace: !!sheet });

  // Work worked out from the paperwork, first; then live numbers; then the page's own lines.
  const projects = projectsStore.use();
  const actions: NextAction[] = useMemo(() => {
    if (!isClient) return nextActions(p, now, projects);
    const mine = docsForClient(p, data.client.user.company);
    return mine.filter((d) => clientAction(d) === "sign" || clientAction(d) === "pay").map((d) => ({
      id: d.id, tone: clientAction(d) === "pay" ? "money" : "ready", title: clientAction(d) === "pay" ? `${d.number} to pay` : `${docLabel(d)} to sign`,
      detail: clientAction(d) === "pay" ? `${inr(totalOf(d))}${isOverdue(d, now) ? " · overdue" : ""}` : d.title, cta: clientAction(d) === "pay" ? "Pay" : "Sign", run: { type: "open", id: d.id },
    }));
  }, [isClient, p, now, data.client.user.company, projects]);
  const live: Item[] = useMemo(() => {
    if (isClient || (!p.docs.length && !p.leads.length)) return [];
    const m = money(p, now);
    const out: Item[] = [];
    if (m.outstanding) out.push({ top: "Still to collect", main: `${inr(m.outstanding)} across ${m.openCount} invoice${m.openCount === 1 ? "" : "s"}` });
    if (m.collectedThisMonth) out.push({ top: "Collected this month", main: inr(m.collectedThisMonth) });
    const open = p.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
    if (open.length) out.push({ top: "Open pipeline", main: `${inr(open.reduce((s, l) => s + l.value, 0))} · ${open.length} leads` });
    return out;
  }, [isClient, p, now]);
  const feed: Item[] = [
    ...actions.map((a) => ({ top: `Lee · ${a.detail}`, main: a.title, action: a })),
    ...live,
    ...(feeds[path] ?? feeds["/"] ?? []),
  ];

  // A shared document link (…?doc=<id>) opens that document.
  const docParam = useSearchParams().get("doc");
  useEffect(() => { if (docParam && p.docs.some((d) => d.id === docParam)) docOpener.open(docParam); }, [docParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(true); // collapsed by default; the tab below opens it
  const [list, setList] = useState(false);
  useEffect(() => { setI(0); }, [path]);
  useEffect(() => {
    if (paused || hidden || list || reduceMotion()) return;
    const t = setInterval(() => { if (!document.documentElement.classList.contains("sheet-open")) setI((n) => (n + 1) % Math.max(1, feed.length)); }, 3600);
    return () => clearInterval(t);
  }, [paused, hidden, list, feed.length]);
  const item = feed[i % Math.max(1, feed.length)];
  const run = (a: NextAction) => { haptic(14); if (isClient) { go("documents"); docOpener.open(a.run.type === "open" ? a.run.id : ""); } else runAction(a, go); };
  const spring = { type: "spring", stiffness: 360, damping: 30 } as const;

  const host = (
    <>
      {isClient ? <ClientDocRoute sheet={sheet} go={go} /> : <DocHost audience="studio" studio={studio} />}
      <GlobalToast />
    </>
  );
  if (!item) return host;
  return (
    <>
      {host}
      <div className="notch-bar pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center md:pl-[100px]">
        <motion.div initial={false} animate={{ y: hidden ? "-100%" : 0 }} transition={spring} className="relative flex flex-col items-center">
          <motion.div layout transition={spring} className="notch pointer-events-auto flex min-w-[240px] max-w-[min(92vw,520px)] items-center gap-2 px-3 pb-2.5 pt-2">
            <button type="button" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Resume" : "Pause"} className="min-w-0 flex-1 text-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={path + i + item.main} initial={{ opacity: 0, y: 6, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.35 }} className="whitespace-nowrap">
                  <div className="truncate text-[10.5px] text-ink-foreground/55">{item.top}</div>
                  <div className="flex items-center justify-center gap-2 truncate text-[13px] font-medium">
                    {item.action ? <Lee mood="dash" size={16} flat /> : <span className="pix grid grid-cols-3 gap-[1.5px]">{Array.from({ length: 9 }, (_, k) => <span key={k} style={{ animationDelay: `${(k * 137) % 900}ms` }} />)}</span>}
                    <span className="truncate">{item.main}</span>
                    {paused && <span className="rounded-full bg-ink-foreground/15 px-1.5 text-[9.5px]">Paused</span>}
                  </div>
                </motion.div>
              </AnimatePresence>
            </button>
            {item.action && <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => run(item.action!)} className="bg-success shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold text-primary-foreground">{item.action.cta}</motion.button>}
            {actions.length > 0 && <button type="button" onClick={() => setList((v) => !v)} aria-expanded={list} aria-label="All suggestions" className="grid h-7 min-w-7 shrink-0 place-items-center rounded-full bg-ink-foreground/15 px-1.5 text-[11px] font-semibold tabular-nums">{list ? <X className="h-3.5 w-3.5" /> : actions.length}</button>}
          </motion.div>

          {/* Everything Lee would do, as a list */}
          <AnimatePresence>
            {list && (
              <motion.ul initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.97 }} transition={spring}
                className="notch pointer-events-auto mt-1.5 flex max-h-[60dvh] w-[min(92vw,440px)] flex-col gap-1 overflow-y-auto rounded-[24px] p-2">
                {actions.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 rounded-[16px] px-2.5 py-2 hover:bg-ink-foreground/[0.07]">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${a.tone === "urgent" ? "bg-[oklch(0.68_0.2_25)]" : a.tone === "ready" ? "bg-[oklch(0.75_0.15_150)]" : a.tone === "money" ? "bg-[oklch(0.8_0.14_85)]" : "bg-ink-foreground/40"}`} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{a.title}</span><span className="block truncate text-[11px] text-ink-foreground/55">{a.detail}</span></span>
                    <button type="button" onClick={() => { run(a); if (actions.length <= 1) setList(false); }} className="bg-success shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold text-primary-foreground">{a.cta}</button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>

          {/* Toggle tab: hangs below the notch, stays visible when hidden; shows how many things Lee can do */}
          <button onClick={() => { setHidden((h) => !h); setList(false); }} aria-label={hidden ? `Show overview${actions.length ? `, ${actions.length} suggestions` : ""}` : "Hide overview"}
            className={`pointer-events-auto absolute top-full mt-1 flex h-5 items-center gap-1 rounded-full bg-ink px-2 text-ink-foreground/80 shadow-md transition-transform hover:scale-110 active:scale-95 ${list ? "hidden" : ""}`}>
            {hidden && actions.length > 0 && <span className="bg-success grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[9px] font-bold text-primary-foreground">{actions.length}</span>}
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={hidden ? "d" : "u"} initial={{ y: hidden ? -6 : 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: hidden ? 6 : -6, opacity: 0 }} transition={{ duration: 0.18 }}>
                {hidden ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </motion.div>
      </div>
    </>
  );
}
