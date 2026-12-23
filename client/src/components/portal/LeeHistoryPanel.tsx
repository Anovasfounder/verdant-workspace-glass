import { plainLee } from "@/lib/lee-format";
import {
  ArrowUpRight,
  LayoutGrid,
  MessageSquare,
  Search,
  SquarePen,
  X,
} from "lucide-react";
import { useState } from "react";
import { searchLeeThreads, type LeeHistory } from "@/data/lee-history";
import { useIsPhone } from "./FullScreenChat";

export function LeeHistoryPanel({
  history,
  onSelect,
  onActions,
  onClose,
}: {
  history: LeeHistory;
  onSelect: (id: string | null) => void;
  onActions: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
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
    </section>
  );
}
