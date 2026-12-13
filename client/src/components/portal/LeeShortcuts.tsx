import { useState } from "react";
import { ArrowLeft, ArrowUpRight, CalendarDays, FileText, Receipt, Search, UserPlus, Wand2 } from "lucide-react";
import { searchItems, type SearchItem } from "@/data/activity";
import type { Audience } from "@/data/assistant";
import { sectionList } from "@/data/team";
import { intent } from "./Forms";
import { useSheet } from "./Sheet";
import { useAccess } from "./Workspace";
import { usePortalLive } from "./useMessages";

const studioActions = [
  { label: "Create an invoice", Icon: Receipt, sheet: "documents", form: "new-invoice" },
  { label: "Start a proposal", Icon: FileText, sheet: "documents", form: "new-proposal" },
  { label: "Add a lead", Icon: UserPlus, sheet: "leads", form: "new-lead" },
  { label: "Generate a document", Icon: Wand2, sheet: "tools" },
] as const;

const clientActions = [
  { label: "View my project", Icon: FileText, sheet: "projects" },
  { label: "Check my payments", Icon: Receipt, sheet: "payments" },
  { label: "View my documents", Icon: FileText, sheet: "documents" },
  { label: "View my meetings", Icon: CalendarDays, sheet: "meetings" },
] as const;

const rowClass = "flex min-h-10 w-full items-center gap-3 rounded-[12px] px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06]";

export function LeeShortcuts({ who, onNavigate, filter = "" }: { who: Audience; onNavigate: () => void; filter?: string }) {
  const { can } = useAccess();
  const live = usePortalLive();
  const { current, open, close } = useSheet();
  const [query, setQuery] = useState<string | null>(null);
  const portalActions = clientActions.filter(({ sheet }) => sheet === "meetings" || !live || live.permissions.includes(sheet));
  const sections = who === "client"
    ? [
        { id: "home", label: "Overview" },
        ...portalActions.map(({ sheet, label }) => ({ id: sheet, label })),
        ...(!live || live.permissions.includes("messages") ? [{ id: "messages", label: "Messages" }] : []),
      ]
    : sectionList.filter(({ id }) => can(id));
  const actions = who === "client" ? portalActions : studioActions.filter(({ sheet }) => can(sheet));
  const go = (sheet: string, form?: string) => {
    onNavigate();
    if (form) intent.set(form);
    if (sheet === "home") {
      if (current) close();
    }
    else open(sheet);
  };

  if (filter.trim() || query !== null) {
    const pages: SearchItem[] = sections.map(({ id, label }) => ({ id: `lee-page-${id}`, label, sub: "Page", kind: "section", sheet: id }));
    const results = searchItems(pages, filter.trim() || query || "");
    if (filter.trim()) {
      const matches = actions.filter((a) => a.label.toLowerCase().includes(filter.toLowerCase().trim()));
      if (!matches.length && !results.length) return null;
      return (
        <section aria-label="Suggestions">
          <h2 className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">Go to</h2>
          {matches.map((a) => <button type="button" key={a.label} onClick={() => go(a.sheet, "form" in a ? a.form : undefined)} className={rowClass}>
            <a.Icon size={16} />{a.label}
          </button>)}
          {results.map((item) => <button type="button" key={item.id} onClick={() => go(item.sheet)} className={rowClass}>
            <ArrowUpRight size={16} />{item.label}
          </button>)}
        </section>
      );
    }
    return (
      <section aria-label="Search workspace">
        <form onSubmit={(e) => { e.preventDefault(); if (results[0]) go(results[0].sheet); }} className="mb-2 flex items-center gap-2">
          <button type="button" onClick={() => setQuery(null)} aria-label="Back to quick actions" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><ArrowLeft size={16} /></button>
          <label className="capsule flex h-10 min-w-0 flex-1 items-center gap-2 px-3">
            <Search size={16} className="shrink-0 text-muted-foreground" />
            <input autoFocus value={query ?? ""} onChange={(e) => setQuery(e.target.value)} aria-label="Find a page" placeholder="Search pages" className="min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm" />
          </label>
        </form>
        <ul>
          {results.map((item) => <li key={item.id}><button type="button" onClick={() => go(item.sheet)} className={rowClass}>
            <span className="min-w-0 flex-1"><span className="block truncate">{item.label}</span><span className="block truncate text-xs text-muted-foreground">{item.sub}</span></span>
            <ArrowUpRight size={15} className="shrink-0 text-muted-foreground" />
          </button></li>)}
        </ul>
        {results.length === 0 && <p role="status" className="px-2.5 py-3 text-sm text-muted-foreground">No matches for “{query}”.</p>}
      </section>
    );
  }

  return (
    <section aria-label="Quick actions">
      {actions.length > 0 && <>
        <h2 className="px-2.5 pb-1 text-xs font-semibold text-muted-foreground">Quick actions</h2>
        <ul>
          {actions.map((action) => <li key={action.label}><button type="button" onClick={() => go(action.sheet, "form" in action ? action.form : undefined)} className={rowClass}>
            <action.Icon size={17} className="shrink-0 text-muted-foreground" />
            <span className="flex-1">{action.label}</span>
            <ArrowUpRight size={15} className="shrink-0 text-muted-foreground" />
          </button></li>)}
        </ul>
      </>}
      <button type="button" onClick={() => setQuery("")} className={`${rowClass} mt-1 bg-foreground/[0.04]`}>
        <Search size={17} className="shrink-0 text-muted-foreground" />
        Find a page
      </button>
    </section>
  );
}
