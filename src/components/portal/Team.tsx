import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, Check, Copy, Mail, MoreHorizontal, Send, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { roleOrder, roles, sectionList, type Member, type Role, type SectionId } from "@/data/team";
import { defaultSections } from "@/lib/access";
import { membersStore, projectsStore, viewAs } from "@/lib/session";
import { uid } from "@/lib/store";
import { Chips, GhostBtn, InkBtn, Label, Modal, Panel, fieldCls } from "./Forms";
import { haptic } from "./Sheet";
import { SectionHead, Segmented, Switch, Toast } from "./Widgets";
import { AccountSwitcher, MemberAvatar, useAccess } from "./Workspace";

const ease = [0.22, 1, 0.36, 1] as const;
const ownerOnly: SectionId[] = ["team"];
const editable = sectionList.filter((s) => s.id !== "home" && !ownerOnly.includes(s.id));
const tints: Member["tint"][] = ["mint", "lime", "peach", "rose"];

export function TeamPage() {
  const members = membersStore.use();
  const projects = projectsStore.use();
  const { session } = useAccess();
  const [view, setView] = useState<"people" | "roles">("people");
  const [editing, setEditing] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const active = members.filter((m) => m.status === "active").length;
  const editMember = members.find((m) => m.id === editing) ?? null;

  return (
    <>
      <SectionHead eyebrow={session?.workspace ?? "Agency"} title="Team" sub={`${active} active · ${members.length - active} invited · ${projects.length} projects`}
        right={<button onClick={() => { haptic(); setInviting(true); }} className="type-subhead flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95"><UserPlus className="h-4 w-4" /> Invite member</button>} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ease }} className="widget lg:col-span-5">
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
                    <motion.li key={m.id} layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03 } }}>
                      <button onClick={() => m.role !== "owner" && setEditing(m.id)} disabled={m.role === "owner"} className="widget block w-full text-left transition-transform enabled:hover:-translate-y-0.5">
                        <div className="widget-inner flex items-center gap-3 p-3.5">
                          <MemberAvatar m={m} size={44} />
                          <div className="min-w-0 flex-1">
                            <p className="type-subhead truncate font-semibold">{m.name}</p>
                            <p className="type-footnote truncate text-muted-foreground">{roles[m.role].label} · {count} project{count === 1 ? "" : "s"}</p>
                          </div>
                          {(m.status === "invited" || m.role === "owner") && <span className={`type-caption shrink-0 rounded-full px-2.5 py-1 font-medium ${m.role === "owner" ? "bg-ink text-ink-foreground" : "capsule"}`}>{m.status === "invited" ? "Invited" : "Owner"}</span>}
                          {m.role !== "owner" && <MoreHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />}
                        </div>
                      </button>
                    </motion.li>
                  );
                })}
                <li><button onClick={() => setInviting(true)} className="glass flex h-full min-h-[72px] w-full items-center justify-center gap-2 rounded-[28px] text-muted-foreground hover:text-foreground"><UserPlus className="h-4 w-4" /><span className="type-subhead font-medium">Invite someone</span></button></li>
              </motion.ul>
            ) : (
              <motion.div key="r" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}><RoleMatrix /></motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {editMember && <MemberEditor key="e" m={editMember} onClose={() => setEditing(null)} onToast={setToast} />}
        {inviting && <InviteModal key="i" onClose={() => setInviting(false)} onDone={(n) => { setInviting(false); setToast(`Invite sent to ${n}`); }} />}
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

function MemberEditor({ m, onClose, onToast }: { m: Member; onClose: () => void; onToast: (s: string) => void }) {
  const [f, setF] = useState(m);
  const [tab, setTab] = useState<"access" | "projects" | "profile">("access");
  const [confirm, setConfirm] = useState(false);
  const save = () => {
    membersStore.set((ms) => ms.map((x) => (x.id === m.id ? f : x)));
    // keep project teams in step with the member's assignments
    projectsStore.set((ps) => ps.map((p) => {
      const on = f.projects.includes(p.id), was = p.team.includes(m.id);
      if (on === was) return p;
      return on ? { ...p, team: [...p.team, m.id] } : { ...p, team: p.team.filter((t) => t !== m.id), lead: p.lead === m.id ? null : p.lead };
    }));
    onToast(`${f.name.split(" ")[0]}'s access saved`); onClose();
  };
  const remove = () => {
    membersStore.set((ms) => ms.filter((x) => x.id !== m.id));
    projectsStore.set((ps) => ps.map((p) => ({ ...p, team: p.team.filter((t) => t !== m.id), lead: p.lead === m.id ? null : p.lead })));
    onToast(`${m.name} removed`); onClose();
  };
  return (
    <Modal label={`Edit ${m.name}`} onClose={onClose} icon={<ShieldCheck className="h-5 w-5" />} title={m.name} sub={`${m.email} · ${m.status === "invited" ? "Invite pending" : `Joined ${m.joined}`}`}
      footer={<>
        {confirm ? <><span className="type-footnote mr-auto text-destructive">Remove {m.name.split(" ")[0]} from the workspace?</span><GhostBtn onClick={() => setConfirm(false)}>Keep</GhostBtn><button type="button" onClick={remove} className="type-callout h-11 rounded-[10px] bg-destructive px-5 font-semibold text-white">Remove</button></>
          : <><button type="button" onClick={() => setConfirm(true)} className="type-footnote mr-auto flex items-center gap-1.5 font-medium text-destructive"><Trash2 className="h-4 w-4" />Remove</button>
            {m.status === "active" && <GhostBtn onClick={() => { viewAs(m.id); onClose(); }}><ArrowLeftRight className="h-4 w-4" />View as</GhostBtn>}
            <InkBtn onClick={save}><Check className="h-4 w-4" />Save</InkBtn></>}
      </>}>
      <Label label="Role" className="mb-4">
        <Chips items={roleOrder.map((r) => ({ id: r, label: roles[r].label }))} value={f.role} onChange={(r) => setF({ ...f, role: r, title: f.title === roles[f.role].label ? roles[r].label : f.title, sections: defaultSections(r) })} />
        <p className="type-footnote mt-2 text-muted-foreground">{roles[f.role].hint}. Changing the role resets sections to its defaults.</p>
      </Label>
      <Segmented id="member-tab" fill size="sm" value={tab} onChange={setTab} className="mb-3" items={[{ id: "access", label: "Sections" }, { id: "projects", label: "Projects" }, { id: "profile", label: "Profile" }]} />
      {tab === "access" && <Panel><SectionToggles role={f.role} value={f.sections} onChange={(s) => setF({ ...f, sections: s })} /></Panel>}
      {tab === "projects" && <ProjectPicker role={f.role} value={f.projects} onChange={(p) => setF({ ...f, projects: p })} />}
      {tab === "profile" && (
        <div className="space-y-3">
          <Label label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={fieldCls} /></Label>
          <Label label="Job title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={fieldCls} /></Label>
          <Label label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={fieldCls} /></Label>
          {m.status === "invited" && <div className="flex flex-wrap gap-2"><GhostBtn onClick={() => onToast("Invite re-sent")}><Send className="h-4 w-4" />Resend invite</GhostBtn><GhostBtn onClick={() => { setF({ ...f, status: "active", joined: "Today" }); }}><Check className="h-4 w-4" />Mark as joined (demo)</GhostBtn></div>}
        </div>
      )}
    </Modal>
  );
}

function InviteModal({ onClose, onDone }: { onClose: () => void; onDone: (name: string) => void }) {
  const [f, setF] = useState({ name: "", email: "", role: "designer" as Role, title: "", sections: defaultSections("designer"), projects: [] as string[] });
  const [step, setStep] = useState<"form" | "sent">("form");
  const [copied, setCopied] = useState(false);
  const ok = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email);
  const link = `https://quicklee.app/join/${f.email.split("@")[0] || "invite"}-${f.role}`;
  const send = () => {
    const m: Member = { id: uid("m"), name: f.name.trim(), email: f.email.trim(), role: f.role, title: f.title.trim() || roles[f.role].label, sections: f.sections, projects: f.projects, status: "invited", tint: tints[Math.floor(Math.random() * 4)]!, joined: "Invited today" };
    membersStore.set((ms) => [...ms, m]);
    if (f.projects.length) projectsStore.set((ps) => ps.map((p) => (f.projects.includes(p.id) ? { ...p, team: [...p.team, m.id] } : p)));
    setStep("sent");
  };
  if (step === "sent") return (
    <Modal label="Invite sent" onClose={() => onDone(f.name)} icon={<Mail className="h-5 w-5" />} title="Invite sent" sub={`${f.name} · ${roles[f.role].label}`} footer={<InkBtn onClick={() => onDone(f.name)}>Done</InkBtn>}>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-4 text-center">
        <span className="bg-success mx-auto grid h-16 w-16 place-items-center rounded-full text-primary-foreground"><Check className="h-8 w-8" strokeWidth={3} /></span>
        <p className="type-callout mt-4">We emailed <b>{f.email}</b>. They'll see only {f.sections.length + 1} sections{f.projects.length ? ` and ${f.projects.length} project${f.projects.length === 1 ? "" : "s"}` : ""}.</p>
      </motion.div>
      <Panel title="Or share the invite link">
        <div className="flex gap-2"><input readOnly value={link} className={fieldCls} aria-label="Invite link" />
          <button type="button" onClick={() => { navigator.clipboard?.writeText(link).catch(() => {}); setCopied(true); }} className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] border border-foreground/15 hover:border-foreground/35" aria-label="Copy link">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button></div>
      </Panel>
    </Modal>
  );
  return (
    <Modal label="Invite member" onClose={onClose} icon={<UserPlus className="h-5 w-5" />} title="Invite a team member" sub="Pick a role, then fine-tune what they can open"
      footer={<><GhostBtn onClick={onClose}><X className="h-4 w-4" />Cancel</GhostBtn><span className="mr-auto" /><InkBtn disabled={!ok} onClick={send}><Send className="h-4 w-4" />Send invite</InkBtn></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          <Label label="Name"><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Priya Nair" className={fieldCls} /></Label>
          <Label label="Work email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="priya@studio.in" className={fieldCls} /></Label>
        </div>
        <Label label="Role"><Chips items={roleOrder.map((r) => ({ id: r, label: roles[r].label }))} value={f.role} onChange={(r) => setF({ ...f, role: r, sections: defaultSections(r) })} /><p className="type-footnote mt-2 text-muted-foreground">{roles[f.role].hint}</p></Label>
        <Label label="Job title" hint="Optional"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={roles[f.role].label} className={fieldCls} /></Label>
        <Panel title="Sections they can open"><SectionToggles role={f.role} value={f.sections} onChange={(s) => setF({ ...f, sections: s })} /></Panel>
        <Panel title="Assign projects"><ProjectPicker role={f.role} value={f.projects} onChange={(p) => setF({ ...f, projects: p })} /></Panel>
      </div>
    </Modal>
  );
}
