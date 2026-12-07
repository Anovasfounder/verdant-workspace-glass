"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { joinWaitlistAction } from "@/app/actions/waitlist";
import { Lockup } from "@/components/brand/Brand";

/**
 * /waitlist: one calm screen. The headline, a solid-stroke email field (the app's form-field),
 * an ink button that changes state in place, and the answer right below it.
 * Motion is springs on transform and opacity only, so it stays smooth and respects reduced motion.
 */

const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;
const SOFT = { type: "spring", stiffness: 220, damping: 26 } as const;

const LINES = [["Run", "every", "client."], ["Get", "paid", "in", "full."]];

type State = { kind: "idle" } | { kind: "error"; message: string } | { kind: "done"; place: number; existing: boolean };

export default function Waitlist() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [busy, start] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const done = state.kind === "done";

  function submit() {
    if (busy || done) return;
    if (!email.trim()) { setState({ kind: "error", message: "Add your email to join." }); field.current?.focus(); return; }
    start(async () => {
      const r = await joinWaitlistAction({ email, website: honeypot.current?.value ?? "" });
      if (r.ok) setState({ kind: "done", place: r.place, existing: r.existing });
      else { setState({ kind: "error", message: r.message }); field.current?.focus(); }
    });
  }

  let word = 0;
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-20">
      <div className="flex w-full max-w-[440px] flex-col items-center text-center">
        <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={SOFT}>
          <Lockup height={36} mood={done ? "done" : "hello"} />
        </motion.div>

        <h1 className="mt-10 text-[clamp(38px,6vw,56px)] font-semibold leading-[1.02] tracking-[-0.045em]">
          {LINES.map((line, l) => (
            <span key={l} className={`block ${l === 1 ? "text-muted-foreground" : ""}`}>
              {line.map((w) => {
                const i = word++;
                return (
                  <motion.span key={w} className="inline-block" initial={{ opacity: 0, y: "0.45em" }} animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SOFT, delay: 0.12 + i * 0.055 }}>
                    {w}{" "}
                  </motion.span>
                );
              })}
            </span>
          ))}
        </h1>

        <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SOFT, delay: 0.55 }}
          noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-10 flex w-full flex-col gap-3">
          <label htmlFor="wl-email" className="sr-only">Email address</label>
          <input ref={field} id="wl-email" type="email" inputMode="email" autoComplete="email" placeholder="you@studio.com"
            value={email} readOnly={done}
            onChange={(e) => { setEmail(e.target.value); if (state.kind === "error") setState({ kind: "idle" }); }}
            aria-invalid={state.kind === "error"} aria-describedby="wl-answer"
            className={`form-field type-body h-12 w-full px-3.5 text-center transition-opacity ${done ? "opacity-60" : ""}`} />
          {/* Honeypot: hidden from people and screen readers; bots fill it. */}
          <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

          <motion.button type="submit" whileTap={{ scale: done ? 1 : 0.97 }} transition={SPRING} disabled={busy} aria-disabled={done}
            className={`type-callout relative h-12 w-full overflow-hidden rounded-[10px] font-semibold transition-colors duration-300 ${done ? "bg-success text-primary-foreground" : "bg-ink text-ink-foreground"}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={done ? "done" : busy ? "busy" : "idle"} className="absolute inset-0 flex items-center justify-center gap-2"
                initial={{ opacity: 0, y: 18, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -18, scale: 0.9 }} transition={SPRING}>
                {done ? <><Check className="h-[18px] w-[18px]" strokeWidth={2.6} /> You're on the list</>
                  : busy ? <span aria-label="Joining" className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-current border-t-transparent opacity-80" />
                  : <>Join the waitlist <ArrowRight className="h-4 w-4" /></>}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </motion.form>

        <div id="wl-answer" aria-live="polite" className="mt-4 min-h-[44px] w-full">
          <AnimatePresence mode="wait" initial={false}>
            {state.kind === "done" && (
              <motion.p key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ ...SOFT, delay: 0.12 }}
                className="type-subhead text-balance text-muted-foreground">
                {state.existing ? "Already in. " : ""}You're <span className="font-medium text-foreground">#{state.place.toLocaleString("en-IN")}</span> in line. We'll email you when your invite is ready.
              </motion.p>
            )}
            {state.kind === "error" && (
              <motion.p key="error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 5, -3, 0] }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}
                className="type-subhead text-destructive">
                {state.message}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
