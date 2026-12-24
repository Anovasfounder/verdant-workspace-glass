import { useEffect, useRef, useState } from "react";
import { Loader2, Undo2, Wand2 } from "lucide-react";
import { newFigures, tidyWords, type Words, type WriteRequest, type Written } from "@/data/doc-writer";
import { GhostBtn, InkBtn, fieldCls } from "./Forms";
import { apiJsonHeaders } from "@/lib/api-request";

/**
 * Lee writes the document's words from the form's facts, then changes them on request. What it
 * writes lands in the normal fields, so it can be edited by hand; Undo puts the last words back.
 */
const quick = ["Shorter", "More formal", "Warmer tone", "More detail"];
const problems: Record<number, string> = {
  401: "Writing with Lee works once you're signed in to your own workspace.",
  429: "Lee has hit the free limit for now. Try again later, or keep editing by hand.",
  503: "Lee isn't set up on this server yet.",
};

export function AiWriter({ tool, current, facts, onApply }: { tool: WriteRequest["tool"]; current: Words; facts: () => string; onApply: (w: Words) => void }) {
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<Words[]>([]);
  const [said, setSaid] = useState<{ note: string; check: string[] } | null>(null);
  const [error, setError] = useState("");
  // The words as they are when the answer arrives, so Undo also brings back what was typed meanwhile.
  const latest = useRef(current);
  latest.current = current;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const write = async (instruction: string) => {
    if (busy) return;
    setBusy(true); setError(""); setSaid(null);
    const req: WriteRequest = { tool, facts: facts(), draft: current, instruction };
    try {
      const res = await fetch("/api/tools/write", { method: "POST", headers: apiJsonHeaders, body: JSON.stringify(req) });
      const body = (await res.json().catch(() => null)) as { written?: Written; message?: string } | null;
      if (!alive.current) return;
      if (!res.ok || !body?.written) { setError((res.status === 402 && body?.message) || (problems[res.status] ?? "Lee couldn't write that just now. Try again.")); return; }
      const next = tidyWords(body.written);
      setPast((p) => [...p, latest.current]);
      onApply(next);
      setSaid({ note: body.written.note, check: newFigures(next, req) });
      setAsk("");
    } catch {
      if (alive.current) setError("Couldn't reach Lee. Check your connection.");
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const undo = () => { const last = past[past.length - 1]; if (!last) return; onApply(last); setPast(past.slice(0, -1)); setSaid(null); };

  return (
    <div className="edge-lit rounded-[18px] border border-foreground/10 p-2">
      <div className="flex flex-wrap gap-2">
        <input aria-label="Tell Lee what to write or change" value={ask} maxLength={500} onChange={(e) => setAsk(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void write(ask.trim()); } }}
          placeholder={past.length ? "Ask for a change, e.g. add a warranty section" : "Anything Lee should know? Optional"} className={`${fieldCls} !h-11 min-w-[min(100%,13rem)] flex-1`} />
        <InkBtn onClick={() => void write(ask.trim())} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{busy ? "Writing…" : past.length ? "Update" : "Write"}
        </InkBtn>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 px-0.5 pb-0.5">
        {quick.map((q) => <button key={q} type="button" disabled={busy} onClick={() => void write(`Make it: ${q.toLowerCase()}.`)} className="capsule type-footnote h-8 rounded-full px-3 font-medium disabled:opacity-40">{q}</button>)}
        <span className="flex-1" />
        {past.length > 0 && <GhostBtn onClick={undo} disabled={busy}><Undo2 className="h-4 w-4" /> Undo</GhostBtn>}
      </div>
      {error && <p role="alert" className="type-footnote mt-2 px-1.5 pb-1 text-destructive">{error}</p>}
      {said && <p role="status" className="type-footnote mt-2 px-1.5 pb-1 text-muted-foreground">{said.note}{said.check.length ? ` Check these figures, they're not from your records: ${said.check.join(", ")}.` : ""}</p>}
    </div>
  );
}
