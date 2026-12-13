"use client";

import { motion } from "framer-motion";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { Brand, EASE, SectionHead } from "./kit";

const TILES: { name: string; line: string; icon: GlossName; tone: string; tag?: string }[] = [
  { name: "Leads", line: "Every enquiry in one pipeline.", icon: "analytics", tone: "ql-t-sky" },
  { name: "Projects", line: "Scope, stages and revisions, agreed.", icon: "folder", tone: "ql-t-mint" },
  { name: "Documents", line: "Quotes, invoices and contracts with GST.", icon: "documents", tone: "ql-t-peach" },
  { name: "Money", line: "What's paid, what's due, what's late.", icon: "wallet", tone: "ql-t-lime" },
  { name: "Chats", line: "Encrypted chat with every client.", icon: "chat", tone: "ql-t-lilac" },
  { name: "Meetings", line: "Meet or Zoom, booked in a tap.", icon: "calendar", tone: "ql-t-rose", tag: "New" },
];

const FAN: { icon: GlossName; r: number; x: number; z: number }[] = [
  { icon: "wallet", r: -12, x: -64, z: 1 },
  { icon: "folder", r: 0, x: 0, z: 3 },
  { icon: "chat", r: 12, x: 64, z: 2 },
];

export function Bento() {
  return (
    <div id="product" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead eyebrow="Product" title="Everything a client needs." accent="One place." lead="No spreadsheets, no chasing, no tab soup." />

      <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2">
        {/* The feature card: forest, dot grid, a fan of app icons and the wordmark. */}
        <motion.article initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-10%" }} transition={{ duration: 0.9, ease: EASE }}
          className="ql-dk ql-grain group relative col-span-2 flex min-h-[300px] flex-col items-center justify-end overflow-hidden rounded-[28px] bg-[var(--l-forest)] p-7 text-center sm:min-h-[340px] lg:col-span-1 lg:row-span-2">
          <div aria-hidden className="ql-dots absolute inset-0" />
          <div className="relative mb-auto mt-6 h-32 w-56 lg:mt-10">
            {FAN.map((f, i) => (
              <motion.div key={f.icon} initial={{ rotate: 0, x: 0 }} whileInView={{ rotate: f.r, x: f.x }} viewport={{ once: true }} transition={{ duration: 1, ease: EASE, delay: 0.3 + i * 0.06 }}
                style={{ zIndex: f.z }} className="absolute left-1/2 top-1/2 -ml-[46px] -mt-[46px] grid h-[92px] w-[92px] place-items-center rounded-[26px] bg-white/10 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2),inset_0_1px_0_rgb(255_255_255/0.3),0_20px_40px_-16px_rgb(0_0_0/0.8)] backdrop-blur-md transition-transform duration-500 group-hover:-translate-y-1">
                <GlossIcon name={f.icon} className="!h-14 !w-14" />
              </motion.div>
            ))}
          </div>
          <span className="relative"><Brand size={34} tone="dark" still /></span>
          <p className="relative mt-3 max-w-[24ch] text-[15px] leading-snug text-white/60">Your whole studio, in one calm workspace.</p>
        </motion.article>

        {TILES.map((t, i) => (
          <motion.article key={t.name} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-10%" }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.06 * (i + 1) }}
            className={`ql-tile ${t.tone} flex min-h-[176px] flex-col p-4 sm:min-h-[220px] sm:p-6`}>
            <div className="flex items-start justify-between">
              <GlossIcon name={t.icon} className="!h-10 !w-10 sm:!h-12 sm:!w-12" />
              {t.tag && <span className="ql-tag !h-[22px] !px-2 !text-[11px] sm:!h-6 sm:!px-2.5 sm:!text-[12px]">{t.tag}</span>}
            </div>
            <h3 className="mt-auto text-[19px] font-semibold leading-none tracking-[-0.035em] sm:text-[24px]">{t.name}</h3>
            <p className="mt-2 text-[13px] leading-snug sm:text-[14px]" style={{ color: "var(--t-ink)" }}>{t.line}</p>
          </motion.article>
        ))}
      </div>
    </div>
  );
}
