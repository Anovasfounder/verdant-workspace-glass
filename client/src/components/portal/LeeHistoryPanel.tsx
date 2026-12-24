import { plainLee } from "@/lib/lee-format";
import {
  ArrowUpRight,
  Check,
  Clock,
  Undo2,
  LayoutGrid,
  MessageSquare,
  Search,
  SquarePen,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { searchLeeThreads, type LeeHistory } from "@/data/lee-history";
import { useIsPhone } from "./FullScreenChat";
import { useLeeDone } from "@/lib/lee-activity";
import { closeLeeJob, refreshLeeJobs, useLeeJobs } from "@/lib/lee-later";
import { checkText, jobWhen, type LeeJob } from "@/data/lee-jobs";

const jobState: Record<LeeJob["status"], string> = {
  waiting: "Waiting", shown: "Ready in Lee's chat", done: "Done", skipped: "Not needed", cancelled: "Cancelled",
};

const doneWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

export function LeeHistoryPanel({
  history,
  onSelect,
  onActions,
  onClose,
  doneKey,
}: {
  doneKey: string;
  history: LeeHistory;
  onSelect: (id: string | null) => void;
  onActions: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"chats" | "done" | "later">("chats");
  const jobs = useLeeJobs();
  useEffect(() => { if (tab === "later") void refreshLeeJobs(); }, [tab]);
  const done = useLeeDone(doneKey);
  const phone = useIsPhone();
  const search = query.trim();
  const threads = searchLeeThreads(history.threads, search);
  return (
    <section
      aria-label="Chat history"
      className="flex min-h-0 flex-1 flex-col p-3"
    >
      <div className="mb-3 flex items-center justify-between pl-2">
        <h2 className="text-base font-semibold">Chat history</h2>
        <button
          type="button"
          aria-label="Close history"
          data-lee-dismiss
          onClick={onClose}
          className="lee-control"
        >
          <X size={17} />
        </button>
      </div>
      <div role="tablist" aria-label="Show" className="mb-3 flex shrink-0 gap-1 rounded-full bg-foreground/[0.055] p-1">
        {(["chats", "done", "later"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className="h-8 flex-1 rounded-full text-[13px] font-medium text-muted-foreground aria-selected:bg-surface aria-selected:text-foreground aria-selected:shadow-sm">
            {t === "chats" ? "Chats" : t === "done" ? "Done by Lee" : "Later"}
          </button>
        ))}
      </div>
      {tab === "later" ? (
        <ul aria-label="Later" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain">
          {jobs.map((j) => {
            const open = j.status === "waiting" || j.status === "shown";
            const check = checkText(j.job.check);
            return (
              <li key={j.id} className="flex items-start gap-2.5 rounded-2xl px-2 py-2">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${open ? "bg-primary/15 text-primary" : "bg-foreground/[0.06] text-muted-foreground"}`}>
                  {j.status === "done" ? <Check size={13} strokeWidth={2.6} /> : <Clock size={13} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${open ? "font-medium" : "text-muted-foreground"}`}>{j.summary}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {jobWhen(j.due)}{check ? `, ${check}` : ""} · {jobState[j.status]}{j.note ? `: ${j.note}` : ""}
                  </span>
                </span>
                {open && (
                  <button type="button" onClick={() => void closeLeeJob(j.id, "cancelled")} aria-label={`Cancel: ${j.summary}`}
                    className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground">
                    Cancel
                  </button>
                )}
              </li>
            );
          })}
          {!jobs.length && (
            <li className="px-2 py-4 text-sm text-muted-foreground">
              Ask Lee to do something later, like &ldquo;remind Acme on Friday if they still haven&rsquo;t paid&rdquo;. It shows up here, and on the day Lee checks again and asks you first.
            </li>
          )}
        </ul>
      ) : tab === "done" ? (
        <ul aria-label="Done by Lee" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain">
          {done.map((d) => (
            <li key={d.id} className="flex items-start gap-2.5 rounded-2xl px-2 py-2">
              <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${d.undone ? "bg-foreground/[0.06] text-muted-foreground" : "bg-primary/15 text-primary"}`}>
                {d.undone ? <Undo2 size={13} /> : <Check size={13} strokeWidth={2.6} />}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm ${d.undone ? "text-muted-foreground line-through" : "font-medium"}`}>{d.summary}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {doneWhen(d.at)}{d.by ? ` · confirmed by ${d.by}` : ""}{d.undone ? " · undone" : ""}
                </span>
              </span>
            </li>
          ))}
          {!done.length && (
            <li className="px-2 py-4 text-sm text-muted-foreground">
              Things Lee does for you, after you confirm them, are listed here.
            </li>
          )}
        </ul>
      ) : <>
      <label className="mb-3 flex shrink-0 items-center gap-2 rounded-2xl bg-foreground/[0.055] px-3 py-2.5">
        <Search className="shrink-0 text-muted-foreground" size={16} />
        <input
          type="search"
          autoFocus={!phone}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search chats"
          placeholder="Search chats"
          className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm"
        />
      </label>
      <button
        type="button"
        onClick={() => onSelect(null)}
        className="lee-menu-item"
      >
        <SquarePen size={17} />
        New chat
      </button>
      <button type="button" onClick={onActions} className="lee-menu-item">
        <LayoutGrid size={17} />
        Quick actions
        <ArrowUpRight size={14} className="ml-auto text-muted-foreground" />
      </button>
      <div className="mb-2 mt-3 border-t border-[var(--hairline)] px-2 pt-4 text-xs font-medium text-muted-foreground">
        {search ? "Results" : "Recent chats"}
      </div>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain">
        {threads.map((thread) => {
          const last = thread.messages.at(-1);
          return (
            <li key={thread.id}>
              <button
                type="button"
                onClick={() => onSelect(thread.id)}
                aria-current={
                  thread.id === history.activeId ? "true" : undefined
                }
                className="lee-menu-item aria-[current=true]:bg-foreground/[0.065]"
              >
                <MessageSquare
                  size={16}
                  className="shrink-0 text-muted-foreground"
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {thread.title}
                  </span>
                  {last?.from === "ai" && (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {last.pending ? "Lee is thinking…" : plainLee(last.reply?.text ?? "")}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
        {!threads.length && (
          <li className="px-2 py-4 text-sm text-muted-foreground">
            {search
              ? "No matching chats"
              : "Your conversations will appear here."}
          </li>
        )}
      </ul>
      </>}
    </section>
  );
}
