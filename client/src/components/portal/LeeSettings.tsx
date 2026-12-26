"use client";

import { Ban } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { cleanOff, LEE_SKILLS, leeSkillInfo, toggleSkill, type LeeSkill } from "@/data/lee-skills";
import { setBusiness, useBusiness, useCanEditBusiness } from "@/lib/business";
import { LeeAutopilot } from "./LeeAutopilot";
import { haptic } from "./Sheet";
import { Switch, Widget } from "./Widgets";

/**
 * Settings → Lee: what Lee may prepare for this workspace (src/data/lee-skills.ts). Lee only ever
 * prepares a card that the person checks and confirms; a skill that's off isn't offered at all.
 * Saved in the business record, so owners and admins change it and everyone else sees it.
 */
const icons: Record<LeeSkill, GlossName> = {
  messages: "chat", meetings: "calendar", clients: "users", projects: "folder", leads: "megaphone", documents: "documents", todos: "todo", later: "calendar", today: "pulse", emails: "wand",
};

/** What Lee can never do, whatever is switched on (the server prompt says the same, and there is no action for it). */
const NEVER = [
  "Take, refund or mark payments",
  "Buy or change your Quicklee plan",
  "Send or sign documents (only drafts)",
  "Add or remove teammates, or change roles",
  "Make portal links or approve client devices",
  "Connect apps, or change your brand or GST",
  "Delete anything (projects can only be archived)",
];

export function LeeSettings({ onToast }: { onToast: (m: string) => void }) {
  const off = cleanOff(useBusiness().leeOff);
  const canEdit = useCanEditBusiness();
  const onCount = LEE_SKILLS.length - off.length;
  const set = (next: LeeSkill[], msg: string) => { haptic(); setBusiness({ leeOff: next }); onToast(msg); };

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] items-start xl:grid-cols-12">
      <LeeAutopilot onToast={onToast} />
      <Widget i={1} className="xl:col-span-7" innerClassName="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <GlossIcon name="wand" className="!h-14 !w-14" />
          <div className="min-w-[12rem] flex-1">
            <p className="type-headline">What Lee can do</p>
            <p className="type-footnote text-muted-foreground">In chat, Lee prepares a card and you check it and confirm. Only what you put on Autopilot above happens on its own. Turn off what you'd rather do yourself.</p>
          </div>
          {canEdit && (
            <button type="button" className="gloss-btn type-footnote h-9 shrink-0 rounded-full px-3.5 font-medium"
              onClick={() => (off.length ? set([], "Lee can do everything here again") : set([...LEE_SKILLS], "Lee will only answer questions"))}>
              {off.length ? "Turn all on" : "Turn all off"}
            </button>
          )}
        </div>

        <ul className="mt-5 flex flex-col">
          {LEE_SKILLS.map((s) => {
            const on = !off.includes(s);
            const { label, body } = leeSkillInfo[s];
            return (
              <li key={s} className="flex min-h-16 items-center gap-3 border-b border-[var(--hairline)] py-3 last:border-0">
                <GlossIcon name={icons[s]} className={`!h-10 !w-10 shrink-0 transition-opacity ${on ? "" : "opacity-40"}`} />
                <span className="min-w-0 flex-1">
                  <span className={`type-callout block font-medium ${on ? "" : "text-muted-foreground"}`}>{label}</span>
                  <span className="type-footnote block text-muted-foreground">{body}</span>
                </span>
                {canEdit ? <Switch on={on} label={label} onChange={(v) => set(toggleSkill(off, s, v), `${label}: ${v ? "on" : "off"}`)} />
                  : <span className="type-footnote shrink-0 font-medium text-muted-foreground">{on ? "On" : "Off"}</span>}
              </li>
            );
          })}
        </ul>
        <p className="type-footnote mt-4 text-muted-foreground">
          {onCount === 0 ? "Lee will still answer questions about your work, but won't prepare anything." : `${onCount} of ${LEE_SKILLS.length} on.`}
          {" "}This applies to everyone in your workspace, and teammates still only get what their role allows.{canEdit ? "" : " Only the owner or an admin can change it."}
        </p>
      </Widget>

      <Widget i={2} className="xl:col-span-5" innerClassName="p-5">
        <p className="type-headline">Lee never does these</p>
        <p className="type-footnote text-muted-foreground">Whatever is switched on. You do them yourself, where they live in the app.</p>
        <ul className="mt-4 space-y-2.5">
          {NEVER.map((n) => (
            <li key={n} className="type-subhead flex items-start gap-3"><Ban className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{n}</li>
          ))}
        </ul>
        <p className="type-footnote mt-4 text-muted-foreground">Everything Lee did for you is listed in the Lee panel under History → Done by Lee, with Undo for edits.</p>
      </Widget>
    </div>
  );
}
