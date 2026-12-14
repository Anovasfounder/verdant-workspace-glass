"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { SectionHead } from "./kit";

type Feature = {
  name: string;
  icon: GlossName;
  href: string;
  labels: string[];
  rows: [string, string, string, string][];
};

const features: Feature[] = [
  {
    name: "Projects", icon: "folder", href: "/demo?sheet=projects",
    labels: ["Client", "Stage", "Progress"],
    rows: [
      ["Online store", "Asha Foods", "Backend", "60%"],
      ["Brand website", "Meera Interiors", "Launch", "85%"],
      ["Booking web app", "Kunal Fitness", "Design", "25%"],
    ],
  },
  {
    name: "Leads", icon: "analytics", href: "/demo?sheet=leads",
    labels: ["Enquiry", "Source", "Next step"],
    rows: [
      ["Menon Realty", "Website and listings", "LinkedIn", "Follow up"],
      ["Bloom Café", "Brand identity", "Instagram", "Send moodboard"],
      ["Kapoor Labs", "Booking web app", "Referral", "Discovery call"],
    ],
  },
  {
    name: "Clients", icon: "briefcase", href: "/demo?sheet=clients",
    labels: ["Contact", "Project", "Stage"],
    rows: [
      ["Asha Foods", "Asha Rao", "Online store", "Backend"],
      ["Meera Interiors", "Meera Shah", "Brand website", "Launch"],
      ["Kunal Fitness", "Kunal Mehta", "Booking web app", "Design"],
    ],
  },
  {
    name: "Documents", icon: "documents", href: "/demo?sheet=documents",
    labels: ["Client", "Document", "Status"],
    rows: [
      ["Contract v2", "Asha Foods", "Contract", "Viewed"],
      ["Website proposal", "Menon Realty", "Proposal", "Draft"],
      ["Confidentiality agreement", "Kapoor Labs", "NDA", "Sent"],
    ],
  },
  {
    name: "Chats", icon: "chat", href: "/demo?sheet=chats",
    labels: ["Project", "Revision", "Client message"],
    rows: [
      ["Asha Foods", "Online store", "Open", "Can the Add to cart button be bigger on phones?"],
      ["Kunal Fitness", "Booking web app", "Open", "Can we add a dark mode option?"],
    ],
  },
  {
    name: "Meetings", icon: "calendar", href: "/demo/client?sheet=meetings",
    labels: ["Client", "Duration", "Format"],
    rows: [
      ["Frontend handover", "Asha Foods", "60 minutes", "In person"],
      ["Design review", "Kunal Fitness", "45 minutes", "Zoom"],
      ["Kick-off call", "Iyer & Co", "30 minutes", "Phone"],
    ],
  },
  {
    name: "Team", icon: "users", href: "/demo?sheet=team",
    labels: ["Job title", "Role", "Assigned projects"],
    rows: [
      ["Priya Nair", "Project lead", "Manager", "Online store, Brand website"],
      ["Rohan Das", "Full-stack developer", "Developer", "Online store, Booking web app"],
      ["Sana Iqbal", "Product designer", "Designer", "Brand website, Booking web app"],
    ],
  },
  {
    name: "Marketing", icon: "megaphone", href: "/demo?sheet=marketing",
    labels: ["Channel", "Format", "Status"],
    rows: [
      ["Project walkthrough", "Instagram", "Reel", "Draft"],
      ["Studio update", "LinkedIn", "Post", "Scheduled"],
    ],
  },
  {
    name: "Tools", icon: "wand", href: "/demo?sheet=tools",
    labels: ["Category", "Document", "Includes"],
    rows: [
      ["Define project scope", "Project", "Scope of work", "Milestones and deliverables"],
      ["Collect client details", "Project", "Onboarding brief", "Kickoff checklist"],
      ["Outline a proposal", "Sales", "Proposal", "Scope and timeline"],
    ],
  },
  {
    name: "Client portal", icon: "home", href: "/demo/client?sheet=projects",
    labels: ["Project", "Phase", "Review status"],
    rows: [
      ["Homepage v3", "Online store", "Frontend", "In review"],
      ["Product page", "Online store", "Frontend", "Approved"],
      ["Brand assets", "Online store", "Design", "Approved"],
    ],
  },
];

function Preview({ feature }: { feature: Feature }) {
  const [selected, setSelected] = useState(0);
  const row = feature.rows[selected]!;
  return (
    <div className="overflow-hidden rounded-[24px] bg-[var(--l-paper)] text-[var(--l-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--l-hair)] px-3 py-3 sm:px-8 sm:py-4">
        <div className="flex items-center gap-2">
          <GlossIcon name={feature.icon} className="!h-8 !w-8 max-[380px]:!hidden" />
          <h3 className="text-base font-semibold sm:text-xl tracking-tight">{feature.name}</h3>
        </div>
        <a href={feature.href} target="_blank" rel="noopener" className="ql-ink h-10 px-3 text-[13px] sm:px-4 sm:text-sm">
          Open demo <ArrowUpRight size={16} /><span className="sr-only"> for {feature.name} in a new tab</span>
        </a>
      </div>
      <div className="grid md:grid-cols-[2fr_3fr]">
        <div role="group" aria-label={feature.name + " examples"} className="flex flex-col gap-1 bg-[var(--l-bg)] p-3 sm:p-5">
          {feature.rows.map(([title, subtitle], i) => (
            <button key={title} type="button" onClick={() => setSelected(i)} aria-pressed={i === selected}
              className="flex items-center justify-between gap-2 rounded-2xl p-3 text-left hover:bg-black/5 aria-pressed:bg-[var(--l-paper)] aria-pressed:shadow-sm sm:p-4">
              <span className="font-medium">{title}<span className="mt-0.5 hidden md:block text-sm font-normal text-[var(--l-mute)]">{subtitle}</span></span>
              <ChevronRight size={17} className="shrink-0 opacity-50" />
            </button>
          ))}
        </div>
        <div aria-live="polite" className="p-4 sm:p-9">
          <motion.div key={selected} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h4 className="text-2xl font-semibold tracking-tight sm:text-3xl">{row[0]}</h4>
            <dl className="mt-4 divide-y divide-[var(--l-hair)]">
              {feature.labels.map((label, i) => (
                <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-[15px]">
                  <dt className="text-[var(--l-mute)]">{label}</dt>
                  <dd className="font-medium">{row[i + 1]}</dd>
                </div>
              ))}
            </dl>
            {feature.name === "Projects" && (
              <div className="h-2 overflow-hidden rounded-full bg-[var(--l-hair)]">
                <motion.div initial={{ width: 0 }} animate={{ width: row[3] }} className="h-full rounded-full bg-[#aa7852]" />
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export function Showcase() {
  const [feature, setFeature] = useState(features[0]!);
  return (
    <div id="watch" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center title="Feature" accent="showcase" lead="Choose a feature to explore sample data." />
      <div className="relative my-6 sm:hidden">
        <select aria-label="Filter demos by feature" value={feature.name}
          onChange={(event) => setFeature(features[event.target.selectedIndex]!)}
          className="h-12 w-full appearance-none rounded-full bg-white px-5 text-base font-medium text-black">
          {features.map((item) => <option key={item.name}>{item.name}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-4 top-3 text-black" />
      </div>
      <div role="group" aria-label="Filter demos by feature" className="my-8 hidden sm:flex flex-wrap justify-center gap-2">
        {features.map((item) => (
          <button key={item.name} type="button" aria-pressed={feature === item} onClick={() => setFeature(item)}
            className="rounded-full bg-white/10 px-3 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/20 aria-pressed:bg-white aria-pressed:text-black">
            {item.name}
          </button>
        ))}
      </div>
      <div className="ql-shell ql-shell-dark mx-auto max-w-[960px]">
        <Preview key={feature.name} feature={feature} />
      </div>
    </div>
  );
}
