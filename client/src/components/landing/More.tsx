"use client";

import { Lock, Plus } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { FAQ } from "./faq";
import { Reveal, SectionHead } from "./kit";

/* ---------------- Private by default ---------------- */

const TRUST: { icon: GlossName; title: string; line: string }[] = [
  { icon: "chat", title: "Chats only you two can read.", line: "Sealed in the browser. Keys never reach our servers." },
  { icon: "connections", title: "Links, not passwords.", line: "You approve each client device with a four-digit code." },
  { icon: "users", title: "Your workspace, sealed.", line: "Teammates see only what their role allows." },
];

/*
 * The lens (reference: a chromatic glass pill over a card of text). The message underneath is what
 * the server holds: sealed text. Only under the lens, your browser's key, do the words read plainly.
 * The lens and the plain copy inside it move with one pair of matching keyframes.
 */
const PLAIN = ["Hi Riya, the logo files look", "great. Approving v3, send the", "invoice when ready and we'll", "pay the same day. Thanks!"];
const SEALED = PLAIN.map((line, i) => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789+/";
  let s = 11 + i * 7;
  return Array.from(line, (ch) => (ch === " " ? " " : abc[(s = (s * 31 + 7) % 997) % abc.length])).join("");
});

function Lens() {
  return (
    <div className="ql-lens-stage">
      <div className="ql-lens-card">
        <p className="flex items-center gap-2 text-[13px] font-medium text-white/50"><span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[11px] font-semibold text-white">A</span>Asha Foods · to Riya</p>
        <div className="ql-lens-text relative mt-5" aria-label={PLAIN.join(" ")} role="img">
          <div aria-hidden className="text-white/30">{SEALED.map((l, i) => <p key={i} className="ql-lens-line">{l}</p>)}</div>
          <div aria-hidden className="ql-lens">
            <div className="ql-lens-read">{PLAIN.map((l) => <p key={l} className="ql-lens-line">{l}</p>)}</div>
          </div>
        </div>
        <p className="mt-6 flex items-center gap-1.5 text-[13px] font-medium text-white/50"><Lock className="h-3.5 w-3.5" />End-to-end encrypted</p>
      </div>
    </div>
  );
}

export function Trust() {
  return (
    <div id="security" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16 [&>*]:min-w-0">
        <div>
          <SectionHead eyebrow="Security" title="Private" accent="by default." lead="Client work is confidential. Quicklee is built that way from the database up." />
          <ul className="mt-9 flex flex-col">
            {TRUST.map((t, i) => (
              <Reveal as="li" key={t.title} delay={0.05 * i} className="flex items-start gap-4 border-t border-[var(--l-hair)] py-5 last:border-b">
                <GlossIcon name={t.icon} className="!h-11 !w-11 shrink-0" />
                <div>
                  <h3 className="text-[17px] font-semibold leading-tight tracking-[-0.02em] sm:text-[19px]">{t.title}</h3>
                  <p className="mt-1 text-[15px] leading-snug text-[var(--l-mute)]">{t.line}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
        <Reveal delay={0.1} y={30}><Lens /></Reveal>
      </div>
    </div>
  );
}

/* ---------------- FAQ ---------------- */

export function Faq() {
  return (
    <div id="faq" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <SectionHead eyebrow="FAQ" title="Good" accent="questions." />
        <Reveal delay={0.1} className="flex flex-col">
          {FAQ.map(([q, a]) => (
            <details key={q} className="ql-faq group border-b border-[var(--l-hair)] first:border-t">
              <summary className="flex min-h-[64px] items-center justify-between gap-6 py-4 text-[clamp(17px,1.4vw,20px)] font-semibold tracking-[-0.025em]">
                {q}
                <span className="ql-plus grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--l-paper)] shadow-[0_0_0_1px_var(--l-hair)]"><Plus className="h-4 w-4" /></span>
              </summary>
              <p className="-mt-1 max-w-[56ch] pb-5 text-[16px] leading-relaxed text-[var(--l-mute)]">{a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </div>
  );
}
