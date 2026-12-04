import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Check, CheckCheck, Download, Eye, FileText, Mail, Paperclip, Phone, PenLine, Wallet } from "lucide-react";
import { autoReplies, chatWith, cMessages, fallbackReply, quickReplies, type CMsg } from "@/data/clientMessages";
import { inr } from "./useCountUp";
import { haptic, useSheet } from "./Sheet";
import { Thumb } from "./TopMenus";
import { SectionHead, Widget, springy } from "./Widgets";

type Filter = "all" | "revision" | "payment" | "file";
const filters: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "revision", label: "Revisions" }, { id: "payment", label: "Payments" }, { id: "file", label: "Files" }];
const match = (m: CMsg, f: Filter) => f === "all" || m.kind === f || (f === "file" && m.kind === "delivery");

function Bubble({ m, last }: { m: CMsg; last: boolean }) {
  const { open } = useSheet();
  const me = m.from === "me";
  const base = `max-w-[min(560px,82%)] ${me ? "ml-auto" : ""}`;
  let body;
  if (m.kind === "payment") body = (
    <div className={`money-tile w-[min(300px,80vw)] overflow-hidden rounded-[22px] p-4 ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] opacity-70">Payment request · {m.invoice}</p>
      <p className="display-num mt-1 text-[32px] leading-none">₹{inr(m.amount ?? 0)}</p>
      <p className="mt-1 text-[12.5px] font-medium">{m.title}</p>
      <motion.button whileTap={{ scale: 0.95 }} onClick={() => open("payments")} className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><Wallet className="h-4 w-4" />Open & pay</motion.button>
    </div>
  );
  else if (m.kind === "delivery") body = (
    <div className={`w-[min(340px,80vw)] overflow-hidden rounded-[22px] bg-surface-2 p-2 shadow-soft ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <div className="h-28 rounded-[18px] bg-[linear-gradient(150deg,oklch(0.86_0.1_150),oklch(0.55_0.12_155))] p-3"><span className="block h-2 w-1/2 rounded-full bg-white/80" /><span className="mt-1.5 block h-1.5 w-1/3 rounded-full bg-white/60" /></div>
      <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-2.5">
        <div className="min-w-0"><p className="truncate text-[13.5px] font-semibold">{m.title}</p><p className="truncate text-[11.5px] text-muted-foreground">{m.text}</p></div>
        <motion.button whileTap={{ scale: 0.92 }} onClick={() => open("projects")} className="bg-success flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-medium text-primary-foreground"><Eye className="h-3.5 w-3.5" />Review</motion.button>
      </div>
    </div>
  );
  else if (m.kind === "file") body = (
    <div className={`flex w-[min(340px,80vw)] items-center gap-3 rounded-[22px] bg-surface-2 p-3 shadow-soft ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <Thumb kind="signed" />
      <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{m.text}</p><p className="truncate text-[11px] text-muted-foreground">{m.meta}</p></div>
      <button aria-label="Download" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><Download className="h-4 w-4" /></button>
    </div>
  );
  else if (m.kind === "revision") body = (
    <div className={`w-[min(380px,80vw)] rounded-[22px] p-4 ${me ? "rounded-br-md bg-ink text-ink-foreground" : "rounded-bl-md bg-surface-2 shadow-soft"}`}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] opacity-70"><PenLine className="h-3.5 w-3.5" />Revision #{m.round}</p>
      <p className="mt-1.5 text-[13.5px] leading-snug">{m.text}</p>
      <div className="mt-3 flex gap-1">{["requested", "in progress", "done"].map((s, i) => {
        const at = ["requested", "in progress", "done"].indexOf(m.status ?? "requested");
        return <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-[oklch(0.72_0.17_150)]" : "bg-current opacity-20"}`} />; })}</div>
      <p className="mt-1.5 text-[11px] capitalize opacity-70">{m.status}</p>
    </div>
  );
  else body = <p className={`rounded-[22px] px-4 py-2.5 text-[14px] leading-relaxed ${me ? "bg-success rounded-br-md text-primary-foreground" : "rounded-bl-md bg-surface-2 shadow-soft"}`}>{m.text}</p>;

  return (
    <motion.li layout initial={{ opacity: 0, y: 16, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={springy} className={`${base} flex flex-col ${me ? "items-end" : "items-start"}`} style={{ transformOrigin: me ? "bottom right" : "bottom left" }}>
      {body}
      <span className="mt-1 flex items-center gap-1 px-2 text-[10.5px] text-muted-foreground">{m.time}{me && last && <CheckCheck className="h-3 w-3 text-primary" />}</span>
    </motion.li>
  );
}

export function MessagesPage() {
  const [msgs, setMsgs] = useState(cMessages);
  const [filter, setFilter] = useState<Filter>("all");
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const list = useMemo(() => msgs.filter((m) => match(m, filter)), [msgs, filter]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [list.length, typing]);

  const send = (t: string) => {
    if (!t.trim()) return;
    haptic();
    setFilter("all");
    setMsgs((l) => [...l, { id: `x${Date.now()}`, from: "me", kind: "text", text: t.trim(), time: "Now", day: "Today" }]);
    setText("");
    setTimeout(() => setTyping(true), 600);
    setTimeout(() => { setTyping(false); setMsgs((l) => [...l, { id: `y${Date.now()}`, from: "them", kind: "text", text: autoReplies[t] ?? fallbackReply, time: "Now", day: "Today" }]); }, 2000);
  };

  let lastDay = "";
  const lastMine = [...list].reverse().find((m) => m.from === "me")?.id;
  return (
    <>
    <div className="hidden lg:block"><SectionHead eyebrow={chatWith.studio} title="Messages" sub={`Talk to ${chatWith.name} · revisions, payments and files stay in this thread`} /></div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:h-[calc(100dvh-clamp(240px,9vw+130px,340px))] lg:min-h-[560px] lg:grid-cols-[clamp(280px,20vw,380px)_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col gap-4 lg:flex">
        <Widget i={0} innerClassName="p-5 text-center">
          <div className="relative mx-auto w-fit"><span className="bg-success grid h-20 w-20 place-items-center rounded-[26px] text-[30px] font-semibold text-primary-foreground">A</span>
            <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-[3px] border-surface bg-[oklch(0.72_0.18_150)]" /></div>
          <p className="mt-3 text-[17px] font-semibold">{chatWith.name}</p>
          <p className="text-[12.5px] text-muted-foreground">{chatWith.studio} · {chatWith.replies}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="gloss-btn flex h-11 flex-col items-center justify-center rounded-[16px] text-[11px]"><Phone className="h-4 w-4" /></button>
            <button className="gloss-btn flex h-11 flex-col items-center justify-center rounded-[16px] text-[11px]"><Mail className="h-4 w-4" /></button>
          </div>
        </Widget>
        <Widget i={1} innerClassName="p-4">
          <p className="mb-2 text-[13px] font-semibold">Shared in this chat</p>
          {msgs.filter((m) => m.kind === "file" || m.kind === "delivery").map((m) => (
            <div key={m.id} className="flex items-center gap-3 py-1.5"><FileText className="h-4 w-4 text-muted-foreground" /><span className="min-w-0 flex-1 truncate text-[13px]">{m.title ?? m.text}</span><span className="text-[11px] text-muted-foreground">{m.day}</span></div>
          ))}
        </Widget>
      </aside>

      <section className="widget flex h-[calc(100dvh-180px)] min-h-[440px] flex-col p-2 lg:h-full">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 pb-2.5 pt-2">
          <div className="relative lg:hidden"><span className="bg-success grid h-10 w-10 place-items-center rounded-[14px] font-semibold text-primary-foreground">A</span><span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface bg-[oklch(0.72_0.18_150)]" /></div>
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{chatWith.name}</p><p className="text-[11.5px] text-primary">{typing ? "typing…" : "Online"}</p></div>
          <div className="capsule order-last flex w-full gap-0.5 overflow-x-auto p-0.5 [scrollbar-width:none] sm:order-none sm:w-auto">
            {filters.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={`relative h-8 flex-1 shrink-0 rounded-full px-2.5 text-[12px] font-medium sm:flex-none sm:px-3 ${filter === f.id ? "text-ink-foreground" : "text-muted-foreground"}`}>
                {filter === f.id && <motion.span layoutId="cm-filter" className="ink-ball absolute inset-0 rounded-full" transition={springy} />}<span className="relative">{f.label}</span>
              </button>))}
          </div>
        </div>
        <div className="widget-inner min-h-0 flex-1 overflow-y-auto bg-pane px-3 py-5 sm:px-6">
          <ul className="flex flex-col gap-3">
            {list.map((m) => {
              const sep = m.day !== lastDay ? m.day : null; lastDay = m.day;
              return [
                sep && <li key={`d-${m.id}`} className="my-1 self-center rounded-full bg-background px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-soft">{sep}</li>,
                <Bubble key={m.id} m={m} last={m.id === lastMine} />,
              ];
            })}
            <AnimatePresence>{typing && (
              <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="flex w-16 gap-1 rounded-[20px] bg-surface-2 px-4 py-3 shadow-soft">
                {[0, 1, 2].map((d) => <span key={d} className="anim-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 0.12}s` }} />)}
              </motion.li>)}</AnimatePresence>
            {!list.length && <li className="py-10 text-center text-[13px] text-muted-foreground">Nothing here yet.</li>}
          </ul>
          <div ref={end} />
        </div>
        <div className="flex gap-2 overflow-x-auto px-1 pb-1 pt-2 [scrollbar-width:none]">
          {quickReplies.map((q) => <motion.button key={q} whileTap={{ scale: 0.92 }} onClick={() => send(q)} className="h-9 shrink-0 rounded-full bg-surface-2 px-3.5 text-[12.5px] font-medium shadow-soft">{q}</motion.button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 p-1">
          <button type="button" aria-label="Attach" className="gloss-btn grid h-11 w-11 shrink-0 place-items-center rounded-full"><Paperclip className="h-4 w-4" /></button>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Arjun…" className="h-11 min-w-0 flex-1 rounded-full bg-surface-2 px-4 text-[14px] shadow-soft outline-none" />
          <motion.button whileTap={{ scale: 0.85 }} aria-label="Send" animate={{ scale: text.trim() ? 1 : 0.85, opacity: text.trim() ? 1 : 0.5 }} className="bg-success grid h-11 w-11 shrink-0 place-items-center rounded-full text-primary-foreground">
            {text.trim() ? <ArrowUp className="h-5 w-5" /> : <Check className="h-4 w-4" />}
          </motion.button>
        </form>
      </section>
    </div>
    </>
  );
}
