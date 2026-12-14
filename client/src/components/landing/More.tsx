"use client";

import { Plus } from "lucide-react";
import type { CSSProperties } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { Reveal, SectionHead } from "./kit";

/* ---------------- Private by default ---------------- */

const TRUST: { icon: GlossName; title: string; line: string }[] = [
  { icon: "chat", title: "Chats only you two can read.", line: "End-to-end encrypted. Keys live in your browsers, not on our servers." },
  { icon: "connections", title: "Links, not passwords.", line: "Each client device is approved by you, with a four-digit code." },
  { icon: "users", title: "Your workspace, sealed.", line: "Every query is locked to your studio. Teammates see only what their role allows." },
];

export function Trust() {
  return (
    <div id="security" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-end">
        <SectionHead eyebrow="Security" title="Private" accent="by default." lead="Client work is confidential. Quicklee is built that way from the database up." />
        {/* Mobile: a bento (one wide card, two halves). Desktop: three across. */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={0.06 * i} className={`ql-shell flex ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`} style={{ "--sh-r": "28px", "--sh-p": "6px" } as CSSProperties}>
              <div className={`ql-inner flex w-full flex-col p-4 sm:min-h-[248px] sm:p-6 ${i === 0 ? "min-h-[168px]" : "min-h-[200px]"}`}>
                <GlossIcon name={t.icon} className="!h-11 !w-11 sm:!h-12 sm:!w-12" />
                <h3 className="mt-auto pt-6 text-[17px] font-semibold leading-tight tracking-[-0.025em] sm:text-[19px]">{t.title}</h3>
                <p className="mt-1.5 text-[13px] leading-snug text-[var(--l-mute)] sm:text-[14px]">{t.line}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- FAQ ---------------- */

const FAQ = [
  ["Do my clients need an account?", "No. You send one private link. The first time they open it, you approve their device with a four-digit code."],
  ["Can I send GST invoices?", "Yes. Quotes, invoices, receipts and contracts, with GST worked out, in three clean layouts."],
  ["How do clients pay me?", "They see what's due in their portal, with your UPI and bank details. Online checkout with your own Razorpay account is on the way."],
  ["Who can read my client chats?", "Only the people in the conversation. Messages are encrypted in the browser before they're sent."],
  ["What does Lee do on its own?", "Nothing. Lee drafts messages, meetings and documents, and you confirm each one before it happens."],
  ["Can my team use it?", "Yes. The Agency plan has up to 10 teammates, each with a role and only the sections they need."],
] as const;

export function Faq() {
  return (
    <div id="faq" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <SectionHead eyebrow="FAQ" title="Good" accent="questions." />
        <Reveal delay={0.1} className="flex flex-col">
          {FAQ.map(([q, a]) => (
            <details key={q} className="ql-faq group border-b border-[var(--l-hair)] first:border-t">
              <summary className="flex items-center justify-between gap-6 py-5 text-[clamp(17px,1.4vw,20px)] font-semibold tracking-[-0.025em]">
                {q}
                <span className="ql-plus grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--l-paper)] shadow-[0_0_0_1px_var(--l-hair)]"><Plus className="h-4 w-4" /></span>
              </summary>
              <p className="-mt-1 max-w-[56ch] pb-5 text-[15px] leading-relaxed text-[var(--l-mute)]">{a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </div>
  );
}
