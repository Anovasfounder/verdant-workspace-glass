import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, Lock, Undo2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { roles, sectionList, type Member, type SectionId } from "@/data/team";
import { canSee, visibleProjects } from "@/lib/access";
import { membersStore, projectsStore, useActor, useSession, useSignedInMember, useViewAs } from "@/lib/session";
import { haptic, useSheet } from "./Sheet";

const tintBg: Record<Member["tint"], string> = {
  mint: "bg-[linear-gradient(160deg,oklch(0.86_0.12_155),oklch(0.62_0.14_152))]",
  lime: "bg-[linear-gradient(160deg,oklch(0.85_0.1_235),oklch(0.6_0.13_245))]",
  peach: "bg-[linear-gradient(160deg,oklch(0.88_0.1_65),oklch(0.68_0.15_45))]",
  rose: "bg-[linear-gradient(160deg,oklch(0.84_0.1_305),oklch(0.6_0.15_300))]",
};
export const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** Round gradient avatar for a team member. */
export function MemberAvatar({ m, size = 36, ring }: { m: Pick<Member, "name" | "tint">; size?: number; ring?: boolean }) {
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.35),0_2px_6px_-2px_oklch(0.2_0_0/0.3)] ${tintBg[m.tint]} ${ring ? "ring-2 ring-surface" : ""}`}>{initials(m.name)}</span>
  );
}

/** Overlapping avatars for a project's team. */
export function AvatarStack({ ids, size = 28, max = 4 }: { ids: string[]; size?: number; max?: number }) {
  const members = membersStore.use();
  const list = ids.map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[];
  if (!list.length) return null;
  return (
    <span className="flex items-center" aria-label={list.map((m) => m.name).join(", ")}>
      {list.slice(0, max).map((m, i) => <span key={m.id} style={{ marginLeft: i ? -size * 0.32 : 0 }}><MemberAvatar m={m} size={size} ring /></span>)}
      {list.length > max && <span style={{ marginLeft: -size * 0.32, width: size, height: size }} className="type-footnote grid place-items-center rounded-full bg-muted font-semibold ring-2 ring-surface">+{list.length - max}</span>}
    </span>
  );
}

/** Is this an agency workspace, and who is acting? Plus the section check bound to them. */
export function useAccess() {
  const s = useSession();
  const actor = useActor();
  const agency = s?.kind === "agency";
  return { session: s, actor, agency, can: (id: SectionId) => canSee(actor, id, agency) };
}

/** Projects the current viewer works on. */
export function useMyProjects() {
  const all = projectsStore.use();
  const actor = useActor();
  return useMemo(() => visibleProjects(actor, all), [actor, all]);
}

/** Wraps a section: a member without access sees a calm locked card instead. */
export function SectionGuard({ id, children }: { id: SectionId; children: ReactNode }) {
  const { can, actor } = useAccess();
  const { close } = useSheet();
  if (can(id)) return <>{children}</>;
  const label = sectionList.find((x) => x.id === id)?.label ?? id;
  return (
    <div className="grid min-h-[60dvh] place-items-center text-center">
      <div className="max-w-sm">
        <span className="metal mx-auto grid h-16 w-16 place-items-center rounded-[20px]"><Lock className="h-7 w-7 text-muted-foreground" /></span>
        <h2 className="type-title-2 mt-5">No access to {label}</h2>
        <p className="type-callout mt-2 text-muted-foreground">{actor ? `As ${roles[actor.role].label.toLowerCase()}, ${actor.name.split(" ")[0]} can't open ${label}.` : ""} Ask the workspace owner to turn it on in Team.</p>
        <button onClick={close} className="gloss-btn type-subhead mt-6 h-11 rounded-full px-5 font-medium">Back to home</button>
      </div>
    </div>
  );
}

/** Shown while the owner views the workspace as someone else. */
export function ViewingAsBanner() {
  const viewAs = useViewAs();
  const { session, actor } = useAccess();
  if (!session?.actingAs || !actor) return null;
  return (
    <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
      className="pop-glass fixed bottom-[84px] left-1/2 z-[66] flex -translate-x-1/2 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-1.5 md:bottom-auto md:left-[100px] md:top-5 md:translate-x-0">
      <MemberAvatar m={actor} size={30} />
      <span className="type-footnote whitespace-nowrap"><span className="text-muted-foreground">Viewing as </span><b>{actor.name.split(" ")[0]}</b><span className="text-muted-foreground"> · {roles[actor.role].label}</span></span>
      <button onClick={() => { haptic(); viewAs(null); }} className="type-footnote flex h-8 items-center gap-1 rounded-full bg-ink px-3 font-medium text-ink-foreground"><Undo2 className="h-3.5 w-3.5" />Back to me</button>
    </motion.div>
  );
}

/**
 * Account switcher for agency owners and admins: a swipeable stack of member cards (like
 * flicking through albums in a music app). The centre card is the one you'd switch to;
 * neighbours peek out smaller behind it. Swipe, use the arrows, or tap a side card.
 */
export function AccountSwitcher({ compact, onSwitched }: { compact?: boolean; onSwitched?: () => void }) {
  const viewAs = useViewAs();
  const me = useSignedInMember();
  const session = useSession();
  const members = membersStore.use().filter((m) => m.status === "active");
  const projects = projectsStore.use();
  const currentId = session?.actingAs ?? session?.userId ?? "owner";
  const [i, setI] = useState(() => Math.max(0, members.findIndex((m) => m.id === currentId)));
  if (!me || !members.length) return null;
  const idx = Math.min(i, members.length - 1);
  const go = (n: number) => { const k = (n + members.length) % members.length; if (k !== idx) haptic(); setI(k); };
  const onEnd = (_: unknown, info: PanInfo) => { if (info.offset.x < -40) go(idx + 1); else if (info.offset.x > 40) go(idx - 1); };
  const W = compact ? 196 : 240, H = compact ? 214 : 252;

  return (
    <div className="select-none">
      <div className="relative mx-auto" style={{ height: H + 16 }}>
        {/* clipped, edge-faded stage so side cards never spill out of the panel */}
        <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)]">
        <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} onDragEnd={onEnd} className="absolute inset-0 cursor-grab active:cursor-grabbing">
          {members.map((m, k) => {
            let d = k - idx;
            if (d > members.length / 2) d -= members.length;
            if (d < -members.length / 2) d += members.length;
            const ad = Math.abs(d);
            const isCurrent = m.id === currentId;
            const count = visibleProjects(m, projects).length;
            return (
              <motion.button key={m.id} type="button" onClick={() => (d === 0 ? undefined : go(k))} tabIndex={d === 0 ? 0 : -1} aria-hidden={d !== 0}
                initial={false} animate={{ x: `calc(-50% + ${d * W * 0.62}px)`, scale: d === 0 ? 1 : ad === 1 ? 0.8 : 0.64, opacity: ad > 2 ? 0 : 1, rotateY: Math.max(-1, Math.min(1, d)) * -18 }}
                transition={{ type: "spring", stiffness: 320, damping: 32 }}
                style={{ width: W, height: H, left: "50%", zIndex: 10 - ad, transformPerspective: 1000 }}
                className="absolute top-2 flex flex-col items-center justify-center gap-2 rounded-[30px] bg-surface p-4 text-center shadow-[0_14px_34px_-16px_oklch(0.2_0_0/0.22),0_0_0_1px_var(--hairline)]">
                <span className="relative"><MemberAvatar m={m} size={compact ? 60 : 76} />{isCurrent && <span className="bg-success absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full text-primary-foreground ring-2 ring-surface"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}</span>
                <motion.span initial={false} animate={{ opacity: d === 0 ? 1 : 0 }} className="flex w-full flex-col items-center gap-1">
                  <span className="type-headline mt-1 block w-full truncate">{m.name}</span>
                  <span className="type-footnote block text-muted-foreground">{m.id === me.id ? "You · " : ""}{roles[m.role].label}</span>
                  <span className="mt-1.5 flex gap-1.5 whitespace-nowrap text-[11.5px] font-medium text-muted-foreground"><span className="capsule rounded-full px-2 py-0.5">{count} project{count === 1 ? "" : "s"}</span><span className="capsule rounded-full px-2 py-0.5">{m.role === "owner" || m.role === "admin" ? "All" : m.sections.length + 1} sections</span></span>
                </motion.span>
                {d !== 0 && <span className="type-footnote absolute inset-x-2 bottom-4 truncate font-medium text-muted-foreground">{m.name.split(" ")[0]}</span>}
              </motion.button>
            );
          })}
        </motion.div>
        </div>
        <button type="button" aria-label="Previous account" onClick={() => go(idx - 1)} className="gloss-btn absolute left-0 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" aria-label="Next account" onClick={() => go(idx + 1)} className="gloss-btn absolute right-0 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="mt-3 flex justify-center gap-1.5">{members.map((m, k) => <button key={m.id} aria-label={`Show ${m.name}`} onClick={() => go(k)} className={`h-1.5 rounded-full transition-all ${k === idx ? "w-5 bg-foreground/70" : "w-1.5 bg-foreground/20"}`} />)}</div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.button key={members[idx]!.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
          type="button" disabled={members[idx]!.id === currentId}
          onClick={() => { haptic(14); viewAs(members[idx]!.id === me.id ? null : members[idx]!.id); onSwitched?.(); }}
          className="type-subhead mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-ink-foreground disabled:bg-foreground/[0.07] disabled:text-muted-foreground">
          {members[idx]!.id === currentId ? <><Check className="h-4 w-4" />You're viewing as {members[idx]!.name.split(" ")[0]}</> : <><ArrowLeftRight className="h-4 w-4" />{members[idx]!.id === me.id ? "Switch back to you" : `Switch to ${members[idx]!.name.split(" ")[0]}`}</>}
        </motion.button>
      </AnimatePresence>
    </div>
  );
}
