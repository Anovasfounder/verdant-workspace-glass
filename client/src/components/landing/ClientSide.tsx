"use client";

import { motion, useInView } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { Check, FileSignature, KeyRound, MessageCircle, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EASE, Reveal, SectionHead } from "./kit";
import { useNight } from "./theme";

/*
 * "Your client's side": the client portal itself. Pick a point on the left (or let it turn on its
 * own while in view) and the phone shows that screen. Every screen in public/landing/portal/<theme>
 * is a screenshot of the real portal (/demo/client as Asha Foods, 390 × 844, light and dark theme):
 *   link: the screen a new device sees after Continue on /c/<token> (ClientJoin, waiting, code shown)
 *   work: Projects → Deliveries → Homepage v3 open (Changes · Hold to approve)
 *   docs: Documents · pay: Payments · talk: Messages
 * To change a screen, capture it again at the same size and replace both themes' files.
 */
const POINTS = [
  { id: "link", Icon: KeyRound, title: "One link. No password.", line: "They open your private link; you approve their device with a four-digit code.",
    alt: "Waiting for Arjun Studio: the client's four-digit code, 4827, to read out to the studio" },
  { id: "work", Icon: Check, title: "Work to review", line: "Progress and deliveries in one place. They approve a file or ask for changes.",
    alt: "A delivery, Homepage v3, open in the portal with Changes and Hold to approve" },
  { id: "docs", Icon: FileSignature, title: "Documents to sign", line: "Contracts, proposals and invoices in one list, signed or paid from the portal.",
    alt: "Documents shared by Arjun Studio: a contract to sign, an invoice to pay and earlier documents" },
  { id: "pay", Icon: Wallet, title: "What's due, and how to pay", line: "Your UPI, bank details and QR next to each invoice. You confirm when it lands.",
    alt: "₹24,000 to pay: pay by UPI, bank transfer or QR, then I've paid" },
  { id: "talk", Icon: MessageCircle, title: "Chat and meetings", line: "End-to-end encrypted chat, and the next meeting with its Join link.",
    alt: "Messages with Arjun Studio: updates, a contract file and a delivery to review" },
] as const;

/** A phone holding the real portal screens; only the picked one shows. */
function Phone({ on }: { on: number }) {
  const night = useNight();
  const theme = night ? "dark" : "light";
  return (
    <div className="ql-cs-stage">
      <div className="ql-cs-phone">
        <div className="ql-cs-screen">
          {POINTS.map((p, n) => (
            <img key={`${theme}-${p.id}`} src={`/landing/portal/${theme}/${p.id}.webp`} alt={n === on ? p.alt : ""} aria-hidden={n !== on}
              width={663} height={1435} loading="lazy" decoding="async" draggable={false}
              className="absolute inset-0 h-full w-full select-none object-cover object-top transition-opacity duration-500 ease-out" style={{ opacity: n === on ? 1 : 0 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ClientSide() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (hold || !inView || reduce) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % POINTS.length), 3800);
    return () => window.clearTimeout(id);
  }, [hold, inView, reduce, i]);

  return (
    <div id="portal" ref={ref} className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16 [&>*]:min-w-0">
        <div onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
          <SectionHead eyebrow="Client portal" title="Your client's side," accent="one private link." lead="No account and no app to install. Everything they need from you is in one place." />
          <ol className="mt-9 flex flex-col">
            {POINTS.map((p, n) => {
              const on = n === i;
              return (
                <li key={p.id} className="border-t border-[var(--l-hair)] last:border-b">
                  <button type="button" aria-pressed={on} onClick={() => setI(n)} className="flex w-full items-start gap-4 py-4 text-left">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors duration-300 ${on ? "bg-[var(--l-green)] text-white" : "bg-[var(--l-paper)] text-[var(--l-mute)] shadow-[0_0_0_1px_var(--l-hair)]"}`}>
                      <p.Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[17px] font-semibold leading-tight tracking-[-0.02em] transition-colors sm:text-[18px] ${on ? "" : "text-[var(--l-mute)]"}`}>{p.title}</span>
                      <motion.span initial={false} animate={{ height: on ? "auto" : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.4, ease: EASE }} className="block overflow-hidden">
                        <span className="block pt-1.5 text-[15px] leading-snug text-[var(--l-mute)]">{p.line}</span>
                      </motion.span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <Reveal delay={0.1} y={30}>
          <Phone on={i} />
          <p className="mt-4 text-center text-[13px] text-[var(--l-soft)]">The real client portal, with sample data.</p>
        </Reveal>
      </div>
    </div>
  );
}
