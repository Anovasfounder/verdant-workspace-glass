import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "@tanstack/react-router";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";

type Item = { top: string; main: string };
// Per-page overview lines (sample data until wired to live data).
const feeds: Record<string, Item[]> = {
  "/": [
    { top: "Today", main: "3 tasks due · 2 meetings" },
    { top: "Pipeline", main: "4 open leads worth ₹2.1L" },
    { top: "Kite Labs", main: "Invoice overdue by 5 days" },
    { top: "This month", main: "₹87,900 collected · +44%" },
  ],
  "/clients": [
    { top: "Clients", main: "12 active · 2 new this week" },
    { top: "Asha Foods", main: "Sent you 2 new messages" },
    { top: "Outstanding", main: "₹48,500 across 3 clients" },
  ],
  "/leads": [
    { top: "Pipeline", main: "₹4.3L open across 8 leads" },
    { top: "Ravi Menon · Hot", main: "Follow up today" },
    { top: "Top source", main: "LinkedIn & Referrals" },
  ],
  "/chats": [
    { top: "Chats", main: "3 unread · 2 open revisions" },
    { top: "Asha Foods", main: "Add to cart button bigger?" },
    { top: "Meera Interiors", main: "Paid ₹24,000 via UPI" },
  ],
  "/tools": [
    { top: "Tools", main: "12 generators ready" },
    { top: "Last generated", main: "Proposal · Nimbus Co." },
    { top: "Drafts", main: "2 contracts waiting to send" },
  ],
  "/money": [
    { top: "Asha Foods · INV-013", main: "Paid ₹36,000 via UPI" },
    { top: "Withdrawal · ICICI 3390", main: "₹15,000 processing" },
    { top: "Kite Labs · INV-014", main: "Overdue by 5 days" },
    { top: "This month", main: "₹87,900 earned · +44%" },
  ],
  "/client": [
    { top: "Your project", main: "Online store · 60% done" },
    { top: "Next up", main: "Backend review · Sat 12 Dec" },
    { top: "Amount due", main: "₹24,000 by 2 Dec" },
  ],
  "/client/documents": [
    { top: "Documents", main: "2 waiting for your signature" },
    { top: "Latest", main: "Contract v2 shared today" },
  ],
  "/marketing": [
    { top: "Your page", main: "214 views this week" },
    { top: "Next post", main: "LinkedIn · today 9:00 AM" },
    { top: "Reviews", main: "2 clients ready to ask" },
  ],
  "/documents": [
    { top: "Waiting on clients", main: "5 documents out" },
    { top: "Kite Labs · INV-014", main: "Viewed 4× · overdue" },
  ],
  "/client/projects": [
    { top: "Online store", main: "Launch in 20 days" },
    { top: "To review", main: "Homepage v3 delivered" },
  ],
  "/client/messages": [
    { top: "Arjun Mehta", main: "Online · replies in an hour" },
  ],
  "/client/payments": [
    { top: "INV-015 · Backend & launch", main: "₹24,000 due 2 Dec" },
    { top: "Payment plan", main: "₹36,000 of ₹60,000 paid" },
    { top: "Last payment", main: "₹18,000 via UPI · 4 Nov" },
  ],
};

export function Notch() {
  // A sheet (?sheet=x) gets its own feed: "/x" on the freelancer side, "/client/x" on the client side.
  const path = useLocation({ select: (l) => {
    const base = l.pathname.replace(/\/$/, "") || "/";
    const sheet = (l.search as { sheet?: unknown }).sheet;
    return typeof sheet === "string" ? `${base === "/" ? "" : base}/${sheet}` : base;
  } });
  const feed = feeds[path] ?? feeds["/"]!;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(true); // collapsed by default; the tab below opens it
  useEffect(() => { setI(0); }, [path]);
  useEffect(() => {
    if (paused || hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (!document.documentElement.classList.contains("sheet-open")) setI((n) => (n + 1) % feed.length); }, 3200);
    return () => clearInterval(t);
  }, [paused, hidden, feed.length]);
  const item = feed[i % feed.length]!;
  const spring = { type: "spring", stiffness: 360, damping: 30 } as const;
  return (
    <div className="notch-bar pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center md:pl-[100px]">
      <motion.div initial={false} animate={{ y: hidden ? "-100%" : 0 }} transition={spring} className="relative flex flex-col items-center">
        <motion.button layout onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume overview" : "Pause overview"}
          transition={spring} className="notch pointer-events-auto flex min-w-[220px] flex-col items-center px-6 pb-2.5 pt-2 text-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={path + i} initial={{ opacity: 0, y: 6, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.35 }} className="whitespace-nowrap">
              <div className="text-[10.5px] text-ink-foreground/55">{item.top}</div>
              <div className="flex items-center justify-center gap-2 text-[13px] font-medium">
                <span className="pix grid grid-cols-3 gap-[1.5px]">{Array.from({ length: 9 }, (_, k) => <span key={k} style={{ animationDelay: `${(k * 137) % 900}ms` }} />)}</span>
                {item.main}
                {paused && <span className="rounded-full bg-ink-foreground/15 px-1.5 text-[9.5px]">Paused</span>}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.button>
        {/* Toggle tab: hangs below the notch, stays visible when hidden */}
        <button onClick={() => setHidden((h) => !h)} aria-label={hidden ? "Show overview" : "Hide overview"}
          className="pointer-events-auto absolute top-full mt-1 grid h-5 w-9 place-items-center rounded-full bg-ink text-ink-foreground/80 shadow-md transition-transform hover:scale-110 active:scale-95">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={hidden ? "d" : "u"} initial={{ y: hidden ? -6 : 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: hidden ? 6 : -6, opacity: 0 }} transition={{ duration: 0.18 }}>
              {hidden ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </motion.div>
    </div>
  );
}
