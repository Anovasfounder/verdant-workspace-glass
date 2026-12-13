"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { Check, Globe, Smartphone } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Lee } from "@/components/brand/Brand";
import { SectionHead } from "./kit";

type Story = { n: string; title: ReactNode; line: string; img: string; ui: ReactNode };

const Row = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`flex items-center justify-between gap-3 ${className}`}>{children}</div>;
const Pill = ({ children, className = "" }: { children: ReactNode; className?: string }) => <span className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${className}`}>{children}</span>;

const STORIES: Story[] = [
  {
    n: "01", img: "/landing/pink-clouds.webp", title: <>Win the <span className="text-white/60">lead.</span></>,
    line: "Your public page takes enquiries. Every lead lands in one pipeline.",
    ui: (
      <>
        <Row><Pill className="bg-[#e6effe] text-[#2f5fcf] night:bg-[#5b8cf0]/20 night:text-[#a9c4ff]"><Globe className="h-3.5 w-3.5" /> From your page</Pill><span className="text-[12px] text-black/45 night:text-white/45">2 min ago</span></Row>
        <p className="mt-5 text-[22px] font-semibold tracking-[-0.03em]">Kavya Studio</p>
        <p className="text-[15px] text-black/55 night:text-white/55">Brand identity and a new website</p>
        <Row className="mt-6 border-t border-black/[0.07] night:border-white/[0.09] pt-4"><span className="text-[13px] text-black/50 night:text-white/50">Budget</span><span className="ql-num text-[20px] font-semibold tracking-[-0.03em]">₹60,000</span></Row>
      </>
    ),
  },
  {
    n: "02", img: "/landing/green-hills.webp", title: <>Run the <span className="text-white/60">project.</span></>,
    line: "Scope, stages, revisions and files, agreed up front.",
    ui: (
      <>
        <Row><p className="text-[22px] font-semibold tracking-[-0.03em]">Brand refresh</p><Pill className="bg-[#dff6ee] text-[#0d7d5a] night:bg-[#2fc48b]/20 night:text-[#7ee2b6]">On track</Pill></Row>
        <p className="text-[15px] text-black/55 night:text-white/55">Stage 3 of 5 · Visual direction</p>
        <div className="mt-5 flex gap-1.5">{[1, 1, 0.55, 0, 0].map((f, i) => <span key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.07] night:bg-white/[0.1]"><span className="block h-full rounded-full bg-[var(--l-green)]" style={{ width: `${f * 100}%` }} /></span>)}</div>
        <div className="mt-5 flex flex-wrap gap-2"><Pill className="bg-black/[0.05] night:bg-white/[0.08]">2 revisions left</Pill><Pill className="bg-black/[0.05] night:bg-white/[0.08]">Due 24 Dec</Pill><Pill className="bg-black/[0.05] night:bg-white/[0.08]">6 files</Pill></div>
      </>
    ),
  },
  {
    n: "03", img: "/landing/cloud-sea.webp", title: <>Share the <span className="text-white/60">portal.</span></>,
    line: "One private link per client. No account, no password to forget.",
    ui: (
      <>
        <Row><p className="text-[18px] font-semibold tracking-[-0.02em]">Allow this device?</p><Smartphone className="h-5 w-5 text-black/40 night:text-white/40" /></Row>
        <p className="text-[15px] text-black/55 night:text-white/55">Asha's iPhone wants to open her portal</p>
        <div className="mt-5 flex gap-2">{"4821".split("").map((d, i) => <span key={i} className="ql-num grid h-14 flex-1 place-items-center rounded-[14px] bg-black/[0.05] night:bg-white/[0.08] text-[26px] font-semibold">{d}</span>)}</div>
        <div className="mt-4 flex gap-2"><span className="grid h-11 flex-1 place-items-center rounded-full bg-black/[0.05] night:bg-white/[0.08] text-[14px] font-semibold">Deny</span><span className="ql-ink h-11 flex-1 text-[14px]">Allow</span></div>
      </>
    ),
  },
  {
    n: "04", img: "/landing/dusk-sea.webp", title: <>Get paid <span className="text-white/60">in full.</span></>,
    line: "GST invoices, UPI details and WhatsApp reminders. Money in, on time.",
    ui: (
      <>
        <Row><Pill className="bg-[#dff6ee] text-[#0d7d5a] night:bg-[#2fc48b]/20 night:text-[#7ee2b6]"><Check className="h-3.5 w-3.5" /> Payment received</Pill><Lee mood="done" size={28} still flat /></Row>
        <p className="ql-num mt-5 text-[44px] font-semibold leading-none tracking-[-0.05em]">₹56,640</p>
        <p className="mt-2 text-[15px] text-black/55 night:text-white/55">Asha Foods · UPI · just now</p>
        <Row className="mt-6 border-t border-black/[0.07] night:border-white/[0.09] pt-4"><span className="text-[13px] text-black/50 night:text-white/50">Receipt</span><span className="text-[14px] font-semibold">Sent automatically</span></Row>
      </>
    ),
  },
];

function Card({ s, i, n, progress }: { s: Story; i: number; n: number; progress: MotionValue<number> }) {
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.045]);
  const dim = useTransform(progress, [i / n, (i + 1) / n], [0, i === n - 1 ? 0 : 0.35]);
  return (
    <div className="sticky h-[min(74svh,640px)] min-h-[540px]" style={{ top: `calc(92px + ${i * 22}px)` }}>
      <motion.article style={{ scale }} className="relative h-full origin-top overflow-hidden rounded-[32px] bg-[#1d2433] shadow-[0_-20px_60px_-30px_rgb(0_0_0/0.5)] sm:rounded-[44px]">
        <img src={s.img} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover night:brightness-[0.6] night:saturate-[0.85]" />
        <div className="ql-story-scrim absolute inset-0" />
        <motion.div aria-hidden style={{ opacity: dim }} className="absolute inset-0 bg-black" />
        <div className="relative flex h-full flex-col justify-end gap-8 p-6 lg:justify-between text-white sm:p-10 lg:flex-row lg:items-end lg:p-14">
          <span className="ql-glass-clear ql-grain ql-num absolute left-6 top-6 inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold sm:left-10 sm:top-10 lg:left-14 lg:top-14">{s.n} / 0{n}</span>
          <div className="flex flex-col pt-14 lg:pt-0">
            <h3 className="mt-auto text-[clamp(38px,5vw,78px)] font-semibold leading-[0.96] tracking-[-0.05em] [text-shadow:0_2px_30px_rgb(0_0_0/0.2)] lg:pt-40">{s.title}</h3>
            <p className="mt-3 max-w-[32ch] text-[16px] leading-snug text-white/85 sm:text-[18px]">{s.line}</p>
          </div>
          <div className="ql-shell ql-shell-glass w-full max-w-[380px] shrink-0 text-[var(--l-ink)]" style={{ ["--sh-r" as string]: "30px", ["--sh-p" as string]: "6px" }}><div className="ql-inner ql-grain p-5">{s.ui}</div></div>
        </div>
      </motion.article>
    </div>
  );
}

export function Stack() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  return (
    <div id="flow" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead eyebrow="How it works" title="From hello" accent="to paid." lead="Four steps. Nothing slips through a chat thread again." />
      <div ref={ref} className="mt-12 flex flex-col gap-[12vh]">
        {STORIES.map((s, i) => <Card key={s.n} s={s} i={i} n={STORIES.length} progress={scrollYProgress} />)}
      </div>
    </div>
  );
}
