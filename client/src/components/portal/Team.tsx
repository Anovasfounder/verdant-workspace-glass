import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, Check, Copy, Link2, Mail, MoreHorizontal, Share2, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast as notify } from "sonner";
import { createInviteAction, getInviteAction, revokeInviteAction } from "@/app/actions/team-invites";
import { roleOrder, roles, sectionList, type Member, type Role, type SectionId } from "@/data/team";
import { defaultSections } from "@/lib/access";
import { addMember, newId, removeMember, saveMember } from "@/lib/data-actions";
import { membersStore, projectsStore, useViewAs } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import type { MemberInvite } from "@/server/team-invites";
import { Chips, GhostBtn, InkBtn, Label, Modal, Panel, fieldCls } from "./Forms";
import { haptic } from "./Sheet";
import { SectionHead, Segmented, Switch, Toast } from "./Widgets";
import { AccountSwitcher, MemberAvatar, useAccess } from "./Workspace";
import { reveal } from "./reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const ownerOnly: SectionId[] = ["team"];
const editable = sectionList.filter((s) => s.id !== "home" && !ownerOnly.includes(s.id));
const tints: Member["tint"][] = ["mint", "lime", "peach", "rose"];

export function TeamPage() {
  const members = membersStore.use();
  const projects = projectsStore.use();
  const { session } = useAccess();
  const [view, setView] = useState<"people" | "roles">("people");
  const [editing, setEditing] = useState<{ id: string; tab?: EditorTab } | null>(null);
  const [inviting, setInviting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const active = members.filter((m) => m.status === "active").length;
  const editMember = members.find((m) => m.id === editing?.id) ?? null;

  return (
    <>
      <SectionHead eyebrow={session?.workspace ?? "Agency"} title="Team" sub={`${active} active · ${members.length - active} not joined yet · ${projects.length} project${projects.length === 1 ? "" : "s"}`}
        right={<button onClick={() => { haptic(); setInviting(true); }} className="type-subhead flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95"><UserPlus className="h-4 w-4" /> Add member</button>} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
        <motion.section {...reveal(0)} className="widget lg:col-span-5">
          <div className="widget-inner p-5">
            <div className="flex items-center gap-2"><ArrowLeftRight className="h-4 w-4 text-muted-foreground" /><p className="type-headline">Switch account</p></div>
            <p className="type-footnote mt-1 text-muted-foreground">See the workspace exactly as a teammate does: their sections, their projects. Swipe the cards.</p>
            <div className="mt-5"><AccountSwitcher onSwitched={() => setToast("Switched view")} /></div>
          </div>
        </motion.section>

        <div className="lg:col-span-7">
          <Segmented id="team-view" value={view} onChange={setView} className="mb-4" items={[{ id: "people", label: "People" }, { id: "roles", label: "Roles & access" }]} />
          <AnimatePresence mode="wait" initial={false}>
            {view === "people" ? (
              <motion.ul key="p" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                {members.map((m, i) => {
                  const count = roles[m.role].allProjects ? projects.length : m.projects.length;
                  return (
                    <motion.li key={m.id} layout="position" {...reveal(i)}>
                      <button onClick={() => m.role !== "owner" && setEditing({ id: m.id })} disabled={m.role === "owner"} className="widget block w-full text-left transition-transform enabled:hover:-translate-y-0.5">
                        <div className="widget-inner flex items-center gap-3 p-3.5">
                          <MemberAvatar m={m} size={44} />
                          <div className="min-w-0 flex-1">
                            <p className="type-subhead truncate font-semibold">{m.name}</p>
                            <p className="type-footnote truncate text-muted-foreground">{roles[m.role].label} · {count} project{count === 1 ? "" : "s"}</p>
                          </div>
                          {(m.status === "invited" || m.role === "owner") && <span className={`type-caption shrink-0 rounded-full px-2.5 py-1 font-medium ${m.role === "owner" ? "bg-ink text-ink-foreground" : "capsule"}`}>{m.status === "invited" ? "Not joined" : "Owner"}</span>}
                          {m.role !== "owner" && <MoreHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />}
                        </div>
                      </button>
                    </motion.li>
                  );
                })}
                <li><button onClick={() => setInviting(true)} className="glass flex h-full min-h-[72px] w-full items-center justify-center gap-2 rounded-[28px] text-muted-foreground hover:text-foreground"><UserPlus className="h-4 w-4" /><span className="type-subhead font-medium">Add someone</span></button></li>
              </motion.ul>
            ) : (
              <motion.div key="r" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}><RoleMatrix /></motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {editMember && <MemberEditor key="e" m={editMember} initialTab={editing?.tab} onClose={() => setEditing(null)} onToast={setToast} />}
        {inviting && <MemberDraftModal key="i" onClose={() => setInviting(false)} onDone={(m) => { setInviting(false); setEditing({ id: m.id, tab: "invite" }); }} />}
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}

/** Which sections each role opens by default. Reference only; per-person overrides live on the member. */
function RoleMatrix() {
  const cols = ["admin", "manager", "designer", "developer", "sales", "finance"] as Role[];
  const [pick, setPick] = useState<Role>("manager");
  const has = (sid: SectionId, r: Role) => (sid === "team" ? r === "admin" : roles[r].sections.includes(sid));
  return (
    <div className="widget"><div className="widget-inner overflow-x-auto p-2">
      {/* Phones: one role at a time, so the section names never scroll away. */}
      <div className="sm:hidden">
        <Segmented id="role-matrix" size="sm" value={pick} onChange={setPick} className="mx-1 mt-1" items={cols.map((r) => ({ id: r, label: roles[r].label }))} />
        <ul className="mt-2">
          {sectionList.filter((s) => s.id !== "home").map((s) => (
            <li key={s.id} className="flex items-center gap-3 border-t border-[var(--hairline)] px-3 py-2.5 first:border-t-0">
              <span className="min-w-0 flex-1"><span className="type-subhead block font-medium">{s.label}</span><span className="type-footnote block text-muted-foreground">{s.hint}</span></span>
              {has(s.id, pick) ? <span className="bg-success grid h-6 w-6 shrink-0 place-items-center rounded-full text-primary-foreground" aria-label="Allowed"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span> : <span className="type-footnote shrink-0 text-muted-foreground">No access</span>}
            </li>
          ))}
          <li className="flex items-center gap-3 border-t border-[var(--hairline)] px-3 py-2.5">
            <span className="min-w-0 flex-1"><span className="type-subhead block font-medium">Projects scope</span><span className="type-footnote block text-muted-foreground">All, or only assigned</span></span>
            <span className="type-footnote shrink-0 font-medium">{roles[pick].allProjects ? "All" : "Assigned"}</span>
          </li>
        </ul>
      </div>
      <table className="hidden w-full min-w-[520px] border-separate border-spacing-0 sm:table">
        <thead><tr><th className="type-caption px-3 py-2.5 text-left font-medium text-muted-foreground">Section</th>{cols.map((r) => <th key={r} className="type-caption px-1 py-2.5 font-medium text-muted-foreground">{roles[r].label}</th>)}</tr></thead>
        <tbody>
          {sectionList.filter((s) => s.id !== "home").map((s) => (
            <tr key={s.id} className="[&>td]:border-t [&>td]:border-[var(--hairline)]">
              <td className="px-3 py-2.5"><span className="type-subhead block font-medium">{s.label}</span><span className="type-caption block text-muted-foreground">{s.hint}</span></td>
              {cols.map((r) => { const on = s.id === "team" ? r === "admin" : roles[r].sections.includes(s.id); return (
                <td key={r} className="px-1 text-center">{on ? <span className="bg-success mx-auto grid h-6 w-6 place-items-center rounded-full text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span> : <span className="mx-auto block h-1.5 w-1.5 rounded-full bg-foreground/15" />}</td>); })}
            </tr>
          ))}
          <tr className="[&>td]:border-t [&>td]:border-[var(--hairline)]"><td className="px-3 py-2.5"><span className="type-subhead block font-medium">Projects scope</span><span className="type-caption block text-muted-foreground">All, or only assigned</span></td>
            {cols.map((r) => <td key={r} className="type-caption px-1 text-center font-medium">{roles[r].allProjects ? "All" : "Assigned"}</td>)}</tr>
        </tbody>
      </table>
      <p className="type-footnote px-3 pb-2 pt-3 text-muted-foreground">These are the defaults. Open a person in People to fine-tune their sections and projects.</p>
    </div></div>
  );
}

function SectionToggles({ value, onChange, role }: { value: SectionId[]; onChange: (v: SectionId[]) => void; role: Role }) {
  return (
    <ul className="divide-y divide-[var(--hairline)]">
      <li className="flex items-center justify-between gap-3 py-2.5"><span><span className="type-subhead block font-medium">Home</span><span className="type-footnote block text-muted-foreground">Always on</span></span><Switch on onChange={() => {}} label="Home" /></li>
      {editable.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0"><span className="type-subhead block font-medium">{s.label} {roles[role].sections.includes(s.id) && <span className="type-caption ml-1 text-muted-foreground">default</span>}</span><span className="type-footnote block truncate text-muted-foreground">{s.hint}</span></span>
          <Switch on={value.includes(s.id)} onChange={(on) => onChange(on ? [...value, s.id] : value.filter((x) => x !== s.id))} label={s.label} />
        </li>
      ))}
    </ul>
  );
}

function ProjectPicker({ value, onChange, role }: { value: string[]; onChange: (v: string[]) => void; role: Role }) {
  const projects = projectsStore.use();
  if (roles[role].allProjects) return <p className="type-footnote rounded-[16px] bg-foreground/[0.035] px-4 py-3 text-muted-foreground">{roles[role].label}s see every project.</p>;
  return (
    <div className="grid gap-2">
      {projects.map((p) => { const on = value.includes(p.id); return (
        <button key={p.id} type="button" onClick={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])} aria-pressed={on}
          className={`flex items-center gap-3 rounded-[18px] px-3 py-2.5 text-left ${on ? "bg-foreground/[0.06] shadow-[inset_0_0_0_2px_var(--foreground)]" : "capsule"}`}>
          <span className="min-w-0 flex-1"><span className="type-subhead block truncate font-medium">{p.name}</span><span className="type-footnote block text-muted-foreground">{p.client} · {p.stage}</span></span>
          <span className={`grid h-6 w-6 place-items-center rounded-full ${on ? "bg-success text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--hairline)]"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
        </button>); })}
    </div>
  );
}

type EditorTab = "access" | "projects" | "profile" | "invite";

function MemberEditor({ m, initialTab, onClose, onToast }: { m: Member; initialTab?: EditorTab | undefined; onClose: () => void; onToast: (s: string) => void }) {
  const viewAs = useViewAs();
  const [f, setF] = useState(m);
  const [tab, setTab] = useState<EditorTab>(initialTab ?? (m.status === "invited" ? "invite" : "access"));
  const [confirm, setConfirm] = useState(false);
  const ok = !!f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email);
  const save = async () => {
    onClose();
    if (await saveMember({ ...f, name: f.name.trim(), email: f.email.trim() })) onToast(`${f.name.split(" ")[0]}'s access saved`);
  };
  const remove = async () => {
    onClose();
    if (await removeMember(m.id)) onToast(`${m.name} removed`);
  };
  return (
    <Modal label={`Edit ${m.name}`} onClose={onClose} icon={<ShieldCheck className="h-5 w-5" />} title={m.name} sub={`${m.email} · ${m.status === "invited" ? "Not joined yet" : `Joined ${m.joined}`}`}
      footer={<>
        {confirm ? <><span className="type-footnote mr-auto text-destructive">Remove {m.name.split(" ")[0]} from the workspace?</span><GhostBtn onClick={() => setConfirm(false)}>Keep</GhostBtn><button type="button" onClick={remove} className="type-callout h-11 rounded-[10px] bg-destructive px-5 font-semibold text-white">Remove</button></>
          : <><button type="button" onClick={() => setConfirm(true)} className="type-footnote mr-auto flex items-center gap-1.5 font-medium text-destructive"><Trash2 className="h-4 w-4" />Remove</button>
            {m.status === "active" && <GhostBtn onClick={() => { viewAs(m.id); onClose(); }}><ArrowLeftRight className="h-4 w-4" />View as</GhostBtn>}
            <InkBtn disabled={!ok} onClick={save}><Check className="h-4 w-4" />Save</InkBtn></>}
      </>}>
      <Label group label="Role" className="mb-4">
        <Chips items={roleOrder.map((r) => ({ id: r, label: roles[r].label }))} value={f.role} onChange={(r) => setF({ ...f, role: r, title: f.title === roles[f.role].label ? roles[r].label : f.title, sections: defaultSections(r) })} />
        <p className="type-footnote mt-2 text-muted-foreground">{roles[f.role].hint}. Changing the role resets sections to its defaults.</p>
      </Label>
      <Segmented id="member-tab" fill size="sm" value={tab} onChange={setTab} className="mb-3" items={[...(m.status === "invited" ? [{ id: "invite" as const, label: "Invite" }] : []), { id: "access", label: "Sections" }, { id: "projects", label: "Projects" }, { id: "profile", label: "Profile" }]} />
      {tab === "invite" && <InvitePanel m={m} />}
      {tab === "access" && <Panel><SectionToggles role={f.role} value={f.sections} onChange={(s) => setF({ ...f, sections: s })} /></Panel>}
      {tab === "projects" && <ProjectPicker role={f.role} value={f.projects} onChange={(p) => setF({ ...f, projects: p })} />}
      {tab === "profile" && (
        <div className="space-y-3">
          <Label label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={fieldCls} /></Label>
          <Label label="Job title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={fieldCls} /></Label>
          <Label label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={fieldCls} /></Label>
        </div>
      )}
    </Modal>
  );
}

function MemberDraftModal({ onClose, onDone }: { onClose: () => void; onDone: (m: Member) => void }) {
  const [f, setF] = useState({ name: "", email: "", role: "designer" as Role, title: "", sections: defaultSections("designer"), projects: [] as string[] });
  const ok = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email);
  const save = async () => {
    const m: Member = { id: newId("m"), name: f.name.trim(), email: f.email.trim(), role: f.role, title: f.title.trim() || roles[f.role].label, sections: f.sections, projects: roles[f.role].allProjects ? [] : f.projects, status: "invited", tint: tints[Math.floor(Math.random() * 4)]!, joined: "" };
    if (await addMember(m)) onDone(m);
  };
  return (
    <Modal label="Add member" onClose={onClose} icon={<UserPlus className="h-5 w-5" />} title="Add a team member" sub="Set their role and projects, then send them an invite link to sign in."
      footer={<><GhostBtn onClick={onClose}><X className="h-4 w-4" />Cancel</GhostBtn><span className="mr-auto" /><InkBtn disabled={!ok} onClick={save}><Check className="h-4 w-4" />Save &amp; invite</InkBtn></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          <Label label="Name"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Priya Nair" className={fieldCls} /></Label>
          <Label label="Work email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="priya@studio.in" className={fieldCls} /></Label>
        </div>
        <Label group label="Role"><Chips items={roleOrder.map((r) => ({ id: r, label: roles[r].label }))} value={f.role} onChange={(r) => setF({ ...f, role: r, sections: defaultSections(r) })} /><p className="type-footnote mt-2 text-muted-foreground">{roles[f.role].hint}</p></Label>
        <Label label="Job title" hint="Optional"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={roles[f.role].label} className={fieldCls} /></Label>
        <Panel title="Sections they can open"><SectionToggles role={f.role} value={f.sections} onChange={(s) => setF({ ...f, sections: s })} /></Panel>
        <Panel title="Assign projects"><ProjectPicker role={f.role} value={f.projects} onChange={(p) => setF({ ...f, projects: p })} /></Panel>
      </div>
    </Modal>
  );
}

const inviteLink = (token: string) => `${window.location.origin}/join/${token}`;

/**
 * Team → a member who hasn't joined → Invite. The link lets them create an account (or sign
 * in) with the email above and join this workspace. It works once, for 7 days, and only for
 * that email; making a new link turns the old one off.
 */
function InvitePanel({ m }: { m: Member }) {
  const server = usesServerData();
  const [invite, setInvite] = useState<MemberInvite | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const first = m.name.split(" ")[0] || m.name;

  const load = useCallback(async () => { const r = await getInviteAction(m.id); setInvite(r.ok ? r.data : null); }, [m.id]);
  useEffect(() => { if (server) void load(); }, [server, load]);

  if (!server) {
    return <Panel title="Invite link"><p className="type-footnote text-muted-foreground">Invite links work once the database is connected. Teammates on /demo are samples and can't sign in.</p></Panel>;
  }

  const copy = async (token: string) => {
    try { await navigator.clipboard.writeText(inviteLink(token)); haptic(); notify.success("Invite link copied"); } catch { notify.error("Couldn't copy. Select the link and copy it."); }
  };
  const create = async () => {
    setBusy(true);
    const r = await createInviteAction(m.id);
    setBusy(false);
    if (!r.ok) { notify.error(r.message); return; }
    setInvite(r.data);
    void copy(r.data.token);
  };
  const off = async () => {
    setBusy(true);
    const r = await revokeInviteAction(m.id);
    setBusy(false);
    if (!r.ok) { notify.error(r.message); return; }
    setInvite(null);
    notify.success("Invite link turned off");
  };
  const message = (token: string) => `Hi ${first}, join our workspace on Quicklee: ${inviteLink(token)} (sign up with ${m.email})`;
  const expires = invite ? new Date(invite.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";

  return (
    <Panel title="Invite link" right={invite ? <span className="type-footnote text-muted-foreground">Works until {expires}</span> : undefined}>
      {invite === undefined ? <p className="type-footnote text-muted-foreground">Loading…</p> : invite ? (
        <div className="space-y-3">
          <div className="capsule flex items-center gap-2 rounded-[16px] py-1.5 pl-3 pr-1.5">
            <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input readOnly value={inviteLink(invite.token)} onFocus={(e) => e.target.select()} aria-label="Invite link" className="type-footnote min-w-0 flex-1 bg-transparent outline-none" />
            <button type="button" onClick={() => copy(invite.token)} className="gloss-btn type-footnote flex h-8 items-center gap-1 rounded-full px-3 font-medium"><Copy className="h-3.5 w-3.5" />Copy</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <GhostBtn onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message(invite.token))}`, "_blank", "noopener,noreferrer")}><Share2 className="h-4 w-4" />WhatsApp</GhostBtn>
            <GhostBtn onClick={() => { window.location.href = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Join our workspace on Quicklee")}&body=${encodeURIComponent(message(invite.token))}`; }}><Mail className="h-4 w-4" />Email</GhostBtn>
            <GhostBtn disabled={busy} onClick={off}><X className="h-4 w-4" />Turn off</GhostBtn>
          </div>
          <p className="type-footnote text-muted-foreground">{first} signs up or signs in with <b className="text-foreground">{m.email}</b>, then taps Join. Another email can't use this link. Making a new link turns this one off.</p>
          <button type="button" disabled={busy} onClick={create} className="type-footnote font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Make a new link</button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="type-footnote text-muted-foreground">{first} gets their own sign-in and sees only the sections and projects you gave them. The link works for 7 days, only with {m.email}.</p>
          <InkBtn disabled={busy} onClick={create}><Link2 className="h-4 w-4" />{busy ? "Making link…" : "Make invite link"}</InkBtn>
        </div>
      )}
    </Panel>
  );
}
