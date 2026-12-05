import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, FileText, FolderOpen, Maximize2, Minimize2, PenLine, ReceiptIndianRupee, SquarePen } from "lucide-react";
import { aiEntities, aiGreeting, aiModels, aiPrompts, aiReply, type AiCard, type AiReply, type Audience } from "@/data/assistant";

/**
 * The AI assistant in the quick dock. Layout follows the glass assistant reference:
 * a header with the model picker, new chat and expand; the thread (your messages as ink
 * pills, answers beside a gradient orb with a timeline down to an attached card); and a
 * compact capsule composer at the bottom. Replies come from sample data (data/assistant.ts).
 */
type Msg = { id: string; from: "me"; text: string } | { id: string; from: "ai"; pending: boolean; ms: number; reply?: AiReply };

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const cardIcon: Record<AiCard["kind"], typeof FileText> = { invoice: ReceiptIndianRupee, draft: PenLine, project: FolderOpen, file: FileText };

export function AssistantPanel({ who = "freelancer" }: { who?: Audience }) {
  const [model, setModel] = useState(aiModels[0]);
  const [picker, setPicker] = useState(false);
  const [wide, setWide] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const busy = msgs.some((m) => m.from === "ai" && m.pending);

  useEffect(() => { input.current?.focus(); return () => timers.current.forEach(clearTimeout); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [msgs]);

  const ask = (q: string) => {
    const t = q.trim(); if (!t || busy) return;
    const id = crypto.randomUUID();
    const ms = model.id === "deep" ? 1800 : 900;
    setMsgs((m) => [...m, { id: `${id}-q`, from: "me", text: t }, { id, from: "ai", pending: true, ms }]);
    setText("");
    timers.current.push(window.setTimeout(() => setMsgs((m) => m.map((x): Msg => (x.id === id ? { id, from: "ai", pending: false, ms, reply: aiReply(t, who) } : x))), ms));
  };
  const reset = () => { timers.current.forEach(clearTimeout); setMsgs([]); setText(""); input.current?.focus(); };

  return (
    <motion.div layout transition={spring} className={`relative ${wide ? "w-[min(460px,calc(100vw-24px))]" : "w-[min(360px,calc(100vw-24px))]"}`}>
      <div className={`pop-glass flex flex-col overflow-hidden rounded-[30px] ${wide ? "h-[min(640px,calc(100dvh-230px))] md:h-[min(640px,calc(100dvh-200px))]" : "h-[min(520px,calc(100dvh-230px))] md:h-[min(520px,calc(100dvh-200px))]"}`}>
        {/* Header: model picker, new chat, expand */}
        <div className="relative flex items-center gap-2 border-b border-[var(--hairline)] px-3 py-3">
          <button onClick={() => setPicker((v) => !v)} aria-expanded={picker} aria-haspopup="listbox"
            className="capsule type-callout flex h-10 items-center gap-1.5 pl-4 pr-3 font-medium">
            {model.label}<ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${picker ? "rotate-180" : ""}`} />
          </button>
          <span className="flex-1" />
          <IconBtn label="New chat" onClick={reset}><SquarePen className="h-[18px] w-[18px]" /></IconBtn>
          <IconBtn label={wide ? "Shrink" : "Expand"} onClick={() => setWide((v) => !v)}>{wide ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}</IconBtn>
          <AnimatePresence>
            {picker && (
              <motion.ul role="listbox" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }} transition={spring}
                className="pop-glass absolute left-3 top-[calc(100%-4px)] z-10 w-60 origin-top-left rounded-[24px] p-1.5">
                {aiModels.map((m) => (
                  <li key={m.id}>
                    <button role="option" aria-selected={m.id === model.id} onClick={() => { setModel(m); setPicker(false); }}
                      className="flex w-full items-center gap-3 rounded-[18px] px-3 py-2 text-left hover:bg-foreground/[0.05]">
                      <span className="min-w-0 flex-1"><span className="type-callout block font-medium">{m.label}</span><span className="type-footnote block text-muted-foreground">{m.hint}</span></span>
                      {m.id === model.id && <Check className="h-4 w-4 text-primary" strokeWidth={2.6} />}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>

        {/* Thread */}
        <div ref={scroller} onPointerDown={() => setPicker(false)} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:none]">
          {msgs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-2 text-center">
              <span className="ai-orb h-14 w-14" />
              <div><p className="type-headline">{aiGreeting[who]}</p><p className="type-footnote mt-1 text-muted-foreground">Answers come from your invoices, clients and projects.</p></div>
              <Prompts list={aiPrompts[who]} onPick={ask} />
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {msgs.map((m) => m.from === "me" ? (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}
                  className="type-subhead ml-auto max-w-[85%] rounded-[20px] bg-ink px-4 py-2.5 text-ink-foreground">
                  <Highlighted text={m.text} />
                </motion.div>
              ) : <Answer key={m.id} msg={m} model={model.label} onPick={ask} />)}
            </div>
          )}
        </div>

        {/* Composer */}
        <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="p-3 pt-1">
          <div className="capsule flex h-14 items-center gap-2 pl-4 pr-1.5">
            <span className="type-callout shrink-0 text-muted-foreground" aria-hidden>⌥</span>
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={msgs.length ? "Reply…" : "Ask anything…"} aria-label="Ask the assistant"
              className="type-subhead h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
            <motion.button type="submit" aria-label="Send" disabled={!text.trim() || busy} whileTap={{ scale: 0.9 }}
              className="ink-ball grid h-11 w-11 shrink-0 place-items-center rounded-full transition-opacity disabled:opacity-40">
              <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
            </motion.button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} aria-label={label} title={label} className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground">{children}</button>;
}

function Prompts({ list, onPick }: { list: string[]; onPick: (q: string) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {list.map((s) => <button key={s} onClick={() => onPick(s)} className="gloss-btn type-footnote rounded-full px-3 py-1.5 font-medium">{s}</button>)}
    </div>
  );
}

/** Your message with known names and topics underlined, like the tokens in the reference. */
function Highlighted({ text }: { text: string }) {
  const re = new RegExp(`\\b(${aiEntities.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "gi");
  const parts = text.split(re);
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="underline decoration-[oklch(0.78_0.16_140)] decoration-2 underline-offset-[5px]">{p}</span> : p))}</>;
}

function Answer({ msg, model, onPick }: { msg: Extract<Msg, { from: "ai" }>; model: string; onPick: (q: string) => void }) {
  const r = msg.reply;
  const tail = !!(r?.card || r?.steps);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="grid grid-cols-[28px_1fr] gap-x-3">
      <div className="flex flex-col items-center">
        <span className={`ai-orb h-7 w-7 shrink-0 ${msg.pending ? "is-thinking" : ""}`} />
        {tail && <span className="mt-2 w-px flex-1 bg-foreground/10" />}
        {r?.card && <span className="mb-9 mt-1 h-2 w-2 shrink-0 rounded-full bg-[oklch(0.86_0.17_110)] shadow-[0_0_8px_oklch(0.86_0.17_110)]" />}
      </div>
      <div className="min-w-0">
        <p className="type-footnote flex h-7 items-center gap-2 text-muted-foreground">
          {msg.pending ? <><span>{model}</span><Dots /></> : <><span>{r!.tag}</span><span className="tabular-nums">{(msg.ms / 1000).toFixed(1)}s</span></>}
        </p>
        {r && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <p className="type-subhead mt-1">{r.text}</p>
            {r.steps && (
              <ol className="mt-3 flex flex-col gap-2">
                {r.steps.map((s, i) => (
                  <li key={s} className="type-footnote flex items-start gap-2.5"><span className="capsule grid h-5 w-5 shrink-0 place-items-center text-[11px] font-semibold tabular-nums">{i + 1}</span><span className="pt-0.5">{s}</span></li>
                ))}
              </ol>
            )}
            {r.card && <Card card={r.card} />}
            {r.prompts && <div className="mt-3 [&>div]:justify-start"><Prompts list={r.prompts} onPick={onPick} /></div>}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

function Card({ card }: { card: AiCard }) {
  const Icon = cardIcon[card.kind];
  const [done, setDone] = useState(false);
  return (
    <div className="mt-4">
      <div className="flex items-center gap-3.5">
        <span className="metal grid h-14 w-14 shrink-0 place-items-center rounded-[18px]"><Icon className="h-6 w-6 text-primary" strokeWidth={1.8} /></span>
        <div className="min-w-0 flex-1">
          <p className="type-callout truncate font-medium">{card.title}</p>
          <p className="type-footnote truncate text-muted-foreground">{card.meta}</p>
        </div>
      </div>
      {card.body && <p className="type-footnote mt-3 rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5 italic text-muted-foreground">“{card.body}”</p>}
      <button onClick={() => setDone(true)} disabled={done}
        className={`type-footnote mt-3 flex h-8 items-center gap-1.5 rounded-full px-3 font-medium transition-colors ${done ? "capsule-done" : "gloss-btn"}`}>
        {done ? <><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Done</> : <>{card.cta}<ArrowRight className="h-3.5 w-3.5" /></>}
      </button>
    </div>
  );
}

function Dots() {
  return (
    <span className="flex gap-1" aria-label="Thinking">
      {[0, 1, 2].map((i) => <motion.span key={i} className="h-1 w-1 rounded-full bg-muted-foreground" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />)}
    </span>
  );
}
