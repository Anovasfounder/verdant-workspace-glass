import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import { Bell, FolderKanban, FileText, LayoutGrid, MessageCircle, Send, Sparkles, Wallet, X } from "lucide-react";
import sidebarIcon from "@/assets/icon-sidebar.png.asset.json";
import homeIcon from "@/assets/icon-home.png.asset.json";
import userIcon from "@/assets/icon-user.png.asset.json";
import mascot from "@/assets/mascot.png.asset.json";
import { aiAnswers, aiSuggestions } from "@/data/client";

const nav = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "documents", label: "Documents", Icon: FileText },
  { id: "payments", label: "Payments", Icon: Wallet },
  { id: "messages", label: "Messages", Icon: MessageCircle },
];

export function ClientSidebar() {
  const [expanded, setExpanded] = useState(false);
  return (
    <motion.aside initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0, width: expanded ? 196 : 76 }} transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="glass fixed left-6 top-1/2 z-30 hidden max-h-[calc(100vh-48px)] -translate-y-1/2 flex-col items-start gap-6 overflow-y-auto rounded-[40px] px-4 py-5 [scrollbar-width:none] md:flex">
      <button onClick={() => setExpanded((v) => !v)} aria-label="Toggle sidebar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform hover:scale-105">
        <img src={sidebarIcon.url} alt="" className={`h-6 w-6 transition-transform duration-300 ${expanded ? "" : "rotate-180"}`} />
      </button>
      <nav className="flex flex-col gap-2">
        {nav.map((n, i) => (
          <button key={n.id} title={i === 0 ? n.label : `${n.label} · coming soon`} className="group relative flex h-11 items-center gap-3 rounded-full pr-2 text-sm font-medium text-foreground/80 hover:text-foreground">
            {i === 0 && <motion.span layoutId="client-pill" className="absolute inset-0 rounded-full gloss-btn" />}
            <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform group-hover:scale-105 gloss-btn`}>
              {i === 0 ? <img src={homeIcon.url} alt="" className="h-6 w-6" /> : <n.Icon className="h-[18px] w-[18px] text-ink" strokeWidth={2.2} />}
            </span>
            {expanded && <span className="relative whitespace-nowrap">{n.label}</span>}
          </button>
        ))}
      </nav>
      <button aria-label="My details" className="gloss-btn grid h-11 w-11 place-items-center rounded-full"><img src={userIcon.url} alt="" className="h-6 w-6" /></button>
    </motion.aside>
  );
}

export function ClientMobileBar() {
  return (
    <nav className="glass glass-thin fixed bottom-4 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      <span className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-success px-4 text-sm font-semibold text-primary-foreground"><img src={homeIcon.url} alt="" className="h-5 w-5 invert" /> Overview</span>
      {nav.slice(1).map((n) => <span key={n.id} className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><n.Icon className="h-[18px] w-[18px] text-ink" strokeWidth={2.2} /></span>)}
    </nav>
  );
}

export function ClientTopPill({ freelancer }: { freelancer: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4 }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
        <span className="bg-success grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-primary-foreground">{freelancer[0]}</span>
        <span className="min-w-0"><span className="block text-[11px] leading-none text-muted-foreground">Your studio</span><span className="block truncate text-[13px] font-semibold">{freelancer}</span></span>
      </span>
      <button aria-label="Updates" className="gloss-btn relative grid h-10 w-10 shrink-0 place-items-center rounded-full"><Bell className="h-[18px] w-[18px]" /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" /></button>
      <button aria-label="My details" className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><img src={userIcon.url} alt="" className="h-5 w-5" /></button>
    </motion.div>
  );
}

type Msg = { from: "ai" | "me"; text: string };

export function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "ai", text: "Hi Asha 👋 I know everything about your project, invoices and documents. What would you like to know?" }]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ask = (q: string) => {
    if (!q.trim()) return;
    setMsgs((m) => [...m, { from: "me", text: q }]); setInput(""); setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { from: "ai", text: aiAnswers[q] ?? "I'll check that with Arjun and get back to you. Meanwhile, your project is on track for 20 Dec." }]);
      setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }, 700);
  };
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="glass fixed inset-x-3 bottom-24 z-40 flex max-h-[70vh] flex-col overflow-hidden rounded-[32px] bg-glass-strong sm:inset-x-auto sm:right-6 sm:w-[380px] md:bottom-8 md:right-32">
            <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
              <span className="gloss-btn grid h-10 w-10 place-items-center rounded-2xl"><Sparkles className="h-5 w-5 text-primary" /></span>
              <div className="min-w-0 flex-1"><p className="font-semibold tracking-tight">Project assistant</p><p className="text-[12px] text-muted-foreground">Answers from your project records</p></div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {msgs.map((m, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.from === "me" ? "justify-end" : ""}`}>
                  <p className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-[13px] leading-snug ${m.from === "me" ? "bg-success text-primary-foreground" : "gloss-btn"}`}>{m.text}</p>
                </motion.div>
              ))}
              {typing && <div className="gloss-btn flex w-16 gap-1 rounded-full px-4 py-3">{[0, 1, 2].map((d) => <motion.span key={d} className="h-1.5 w-1.5 rounded-full bg-muted-foreground" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: d * 0.12 }} />)}</div>}
              <div ref={end} />
            </div>
            <div className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {aiSuggestions.map((s) => <button key={s} onClick={() => ask(s)} className="gloss-btn shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium">{s}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex items-center gap-2 p-3">
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything…" className="gloss-btn h-11 min-w-0 flex-1 rounded-full px-4 text-[13px] outline-none" />
              <button aria-label="Send" className="bg-success grid h-11 w-11 shrink-0 place-items-center rounded-full text-primary-foreground"><Send className="h-4 w-4" /></button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
      <button onClick={() => setOpen((v) => !v)} aria-label="AI assistant" className="glass fixed bottom-20 right-3 z-30 grid h-20 w-14 place-items-center rounded-full transition-transform hover:scale-105 sm:right-6 sm:h-32 sm:w-20 md:bottom-8">
        <motion.img src={mascot.url} alt="" className="h-9 w-9 mix-blend-multiply sm:h-12 sm:w-12" animate={{ y: [0, -5, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }} />
      </button>
    </>
  );
}
