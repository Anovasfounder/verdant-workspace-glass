import { useBusiness } from "@/lib/business";
import { PeelFilm } from "./PeelFilm";
import { motion } from "framer-motion";
import { WelcomeKitPanel } from "./WelcomeKit";
import { ArrowLeft, ArrowRight, Briefcase, Check, KeyRound, Plus, Sparkles, UserPlus, X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { portalPermissions, type ClientProfile, type ClientDetails, type ClientStatus, type PortalAccess, type PortalPermission } from "@/data/clients";
import type { Tint } from "@/data/home";
import { newId } from "@/lib/data-actions";
import { useClientsFull } from "@/lib/plan-limits";
import { PlanNote } from "./PlanNote";
import { Chips, EnterHint, GhostBtn, InkBtn, Label, Modal, Options, Panel, Question, QuickPicks, StepBody, StepRail, TermsSlider, ToggleRow, areaCls, fieldCls } from "./Forms";
import { Switch } from "./Widgets";

/* ---------------- helpers (exported for tests) ---------------- */
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

const industries = ["Retail", "Food & beverage", "Fitness", "Real estate", "Interiors", "Education", "Healthcare", "Legal", "Tech", "Other"];
const sources = ["Referral", "LinkedIn", "Instagram", "Website", "Upwork", "Cold outreach", "Event"];
const states = ["Maharashtra", "Karnataka", "Delhi", "Tamil Nadu", "Gujarat", "Telangana", "West Bengal", "Kerala", "Rajasthan", "Uttar Pradesh", "Other"];
const tints: Tint[] = ["mint", "lime", "peach", "rose"];

interface Form {
  name: string; contactRole: string; company: string; email: string; phone: string; whatsapp: string; sameWa: boolean; city: string; website: string;
  industry: string; source: string; status: ClientStatus; contacts: { name: string; role: string }[]; notes: string; tags: string[];
  gstin: string; pan: string; line: string; state: string; pin: string; currency: ClientDetails["currency"]; paymentTerms: string; preferredChannel: string;
  portal: PortalAccess;
}

const steps = ["Contact", "Reach", "Business", "Billing", "Portal", "Notes", "Review"];
const roles = ["Owner", "Founder", "Marketing head", "Manager", "Operations"];

/** Create a client in short steps, one or two questions each (Tally style), then review. */
export function ClientForm({ onClose, onAdd }: { onClose: () => void; onAdd: (c: ClientProfile) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const full = useClientsFull();
  const noGst = useBusiness().gst === false;
  const [at, setAt] = useState(0);
  const [f, setF] = useState<Form>({
    name: "", contactRole: "Owner", company: "", email: "", phone: "", whatsapp: "", sameWa: true, city: "", website: "",
    industry: "", source: "Referral", status: full ? "lead" : "active", contacts: [], notes: "", tags: [],
    gstin: "", pan: "", line: "", state: "Maharashtra", pin: "", currency: "INR", paymentTerms: "Net 7", preferredChannel: "WhatsApp",
    portal: { enabled: true, email: "", permissions: ["projects", "approve", "revisions", "documents", "payments", "messages"] },
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const emailOk = /^\S+@\S+\.\S+$/.test(f.email.trim());
  const gstOk = !f.gstin || GSTIN_RE.test(f.gstin);
  const panOk = !f.pan || PAN_RE.test(f.pan);
  const pinOk = !f.pin || /^\d{6}$/.test(f.pin);
  const portalEmail = f.portal.email || f.email;
  const first = f.name.trim().split(/\s+/)[0] || "them";
  const valid = [!!f.name.trim(), emailOk, !!f.company.trim(), gstOk && panOk && pinOk, !f.portal.enabled || (/^\S+@\S+\.\S+$/.test(portalEmail) && f.portal.permissions.length > 0), true, true];
  const hint = ["Add their name to continue", "A valid email is needed", "Add the company name", `Check ${noGst ? "" : "GSTIN (15 chars), "}PAN (10 chars) and PIN (6 digits)`, "Portal settings need an email and one permission", "", ""][at];
  const last = at === steps.length - 1;
  const next = () => valid[at] && !last && setAt(at + 1);
  /** Enter in a one-line field moves on, like Tally. */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (e.key === "Enter" && !e.shiftKey && t.tagName === "INPUT" && !["checkbox", "range"].includes((t as HTMLInputElement).type)) { e.preventDefault(); next(); }
  };

  const save = async () => {
    if (saving || !valid.every(Boolean)) return;
    setSaving(true);
    const c: ClientProfile = {
      id: newId("c"), name: f.name.trim(), company: f.company.trim(), email: f.email.trim(), phone: f.phone.trim(), city: f.city.trim(), status: f.status,
      tint: tints[Math.floor(Math.random() * 4)]!, since: new Date().toLocaleString("en-IN", { month: "short", year: "numeric" }), billed: 0, outstanding: 0,
      contacts: [{ name: f.name.trim(), role: f.contactRole || "Primary contact" }, ...f.contacts.filter((x) => x.name.trim())],
      tags: [...new Set([f.status === "lead" ? "Lead" : "Client", ...(f.industry ? [f.industry] : []), ...f.tags])], notes: f.notes.trim() || "Added just now.",
      chat: [], updates: [{ id: "n", text: "Client profile created", time: "Just now", kind: "project", at: new Date().toISOString() }],
      details: { contactRole: f.contactRole, whatsapp: f.sameWa ? f.phone : f.whatsapp, website: f.website, industry: f.industry, source: f.source, gstin: f.gstin, pan: f.pan, address: { line: f.line, city: f.city, state: f.state, pin: f.pin }, currency: f.currency, paymentTerms: f.paymentTerms, preferredChannel: f.preferredChannel },
      portal: { ...f.portal, email: portalEmail.trim() },
    };
    try { await onAdd(c); } finally { setSaving(false); }
  };

  return (
    <Modal size="md" label="Add a client" onClose={onClose} icon={<UserPlus />} title="Add a client" sub={f.company || f.name || "Profile, billing and their portal login"}
      footer={<>
        <GhostBtn onClick={() => (at ? setAt(at - 1) : onClose())}><ArrowLeft className="h-4 w-4" />{at ? "Back" : "Cancel"}</GhostBtn>
        <span role="status" className="type-footnote ml-2 mr-auto min-w-0 text-muted-foreground">{!valid[at] && hint}</span>
        {valid[at] && !last && <EnterHint />}
        {last ? <div className="relative w-fit shrink-0 rounded-[10px]"><InkBtn onClick={save} disabled={saving}><Check className="h-4 w-4" />{saving ? "Saving…" : "Save client"}</InkBtn><PeelFilm /></div> : <InkBtn disabled={!valid[at]} onClick={next}>{at === 5 && !f.notes && !f.contacts.length ? "Skip" : "Next"}<ArrowRight className="h-4 w-4" /></InkBtn>}
      </>}>
      <StepRail steps={steps} at={at} onPick={setAt} />
      <div onKeyDown={onKey}>
      <StepBody k={at}>
        {at === 0 && (
          <div className="space-y-6">
            <Question title="Who are you adding?" sub="Start with the person you'll be talking to." />
            <Options value={f.status} onChange={(v) => set("status", v)} items={[
              { id: "active" as ClientStatus, label: "A client", hint: "You're already working together", icon: <Briefcase /> },
              { id: "lead" as ClientStatus, label: "A lead", hint: "Still talking, no project yet", icon: <Sparkles /> },
            ]} />
            {full && f.status === "active" && <PlanNote text={full} />}
            <Label label="Full name"><input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Asha Rao" className={fieldCls} /></Label>
            <Label label="Their role">
              <input value={f.contactRole} onChange={(e) => set("contactRole", e.target.value)} placeholder="Owner, Marketing head…" className={fieldCls} />
              <QuickPicks items={roles} value={f.contactRole} onPick={(v) => set("contactRole", v)} />
            </Label>
          </div>
        )}
        {at === 1 && (
          <div className="space-y-6">
            <Question title={`How do you reach ${first}?`} sub="We use this for invoices and reminders." />
            <Label label="Email"><input autoFocus type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="asha@ashafoods.in" className={fieldCls} /></Label>
            <Label label="Phone" hint="Optional"><input type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98200 11223" className={fieldCls} /></Label>
            <ToggleRow label="WhatsApp is on the same number" on={f.sameWa} onChange={(v) => set("sameWa", v)} />
            {!f.sameWa && <Label label="WhatsApp number"><input type="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="+91 …" className={fieldCls} /></Label>}
            <Label group label="Best way to reach them"><Chips items={["WhatsApp", "Email", "Phone", "Client portal"]} value={f.preferredChannel} onChange={(v) => set("preferredChannel", v)} /></Label>
          </div>
        )}
        {at === 2 && (
          <div className="space-y-6">
            <Question title="Tell us about the business" sub={`Where ${first} works and how they found you.`} />
            <Label label="Company"><input autoFocus value={f.company} onChange={(e) => set("company", e.target.value)} placeholder="Asha Foods" className={fieldCls} /></Label>
            <Label label="Website" hint="Optional"><input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="ashafoods.in" className={fieldCls} /></Label>
            <Label group label="Industry"><Chips items={industries} value={f.industry} onChange={(v) => set("industry", f.industry === v ? "" : v)} /></Label>
            <Label group label="How they found you"><Chips items={sources} value={f.source} onChange={(v) => set("source", v)} /></Label>
          </div>
        )}
        {at === 3 && (
          <div className="space-y-6">
            <Question title="How do you bill them?" sub="Tax details and address are optional. Add them later if you don't have them yet." />
            <Label group label="Currency"><Chips items={["INR", "USD", "EUR", "GBP"] as const} value={f.currency} onChange={(v) => set("currency", v)} /></Label>
            <Label label="Payment terms" hint="Days they get to pay an invoice"><TermsSlider value={f.paymentTerms} onChange={(v) => set("paymentTerms", v)} /></Label>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6 sm:grid-cols-2">
              {!noGst && <Label label="GSTIN" hint={f.gstin && !gstOk ? <span className="text-destructive">15 characters</span> : "Optional"}><input value={f.gstin} maxLength={15} onChange={(e) => set("gstin", e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="27ABCDE1234F1Z5" className={`${fieldCls} tabular-nums uppercase`} /></Label>}
              <Label label="PAN" hint={f.pan && !panOk ? <span className="text-destructive">10 characters</span> : "Optional"}><input value={f.pan} maxLength={10} onChange={(e) => set("pan", e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="ABCDE1234F" className={`${fieldCls} tabular-nums uppercase`} /></Label>
              <Label label="Billing address" hint="Optional" className="sm:col-span-2"><input value={f.line} onChange={(e) => set("line", e.target.value)} placeholder="Unit 4, Baner Road" className={fieldCls} /></Label>
              <Label label="City"><input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Pune" className={fieldCls} /></Label>
              <Label label="PIN" hint={f.pin && !pinOk ? <span className="text-destructive">6 digits</span> : undefined}><input inputMode="numeric" maxLength={6} value={f.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, ""))} placeholder="411045" className={fieldCls} /></Label>
              <Label label="State" className="sm:col-span-2"><select value={f.state} onChange={(e) => set("state", e.target.value)} className={fieldCls}>{states.map((s) => <option key={s}>{s}</option>)}</select></Label>
            </div>
          </div>
        )}
        {at === 4 && (
          <div>
            <Question title={`Give ${first} a portal?`} sub="We make their link as soon as you save. They see progress, approve work and pay." />
            <PortalSettings value={{ ...f.portal, email: portalEmail }} onChange={(p) => set("portal", p)} who={{ name: f.name, company: f.company, city: f.city }} />
          </div>
        )}
        {at === 5 && (
          <div className="space-y-6">
            <Question title="Anything else?" sub="Optional. Only your team sees this." />
            <Label label="Notes"><textarea autoFocus rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Prefers WhatsApp. Pays after a reminder…" className={areaCls} /></Label>
            <div>
              <p className="type-callout font-medium">Other people at the company</p>
              <div className="mt-2 space-y-2">
                {f.contacts.map((p, k) => (
                  <div key={k} className="flex gap-2">
                    <input value={p.name} onChange={(e) => set("contacts", f.contacts.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} placeholder="Name" aria-label="Name" className={fieldCls} />
                    <input value={p.role} onChange={(e) => set("contacts", f.contacts.map((x, j) => (j === k ? { ...x, role: e.target.value } : x)))} placeholder="Role" aria-label="Role" className={fieldCls} />
                    <button type="button" aria-label="Remove person" onClick={() => set("contacts", f.contacts.filter((_, j) => j !== k))} className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] text-muted-foreground hover:bg-foreground/[0.06]"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => set("contacts", [...f.contacts, { name: "", role: "" }])} className="type-callout flex h-12 w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-foreground/20 font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"><Plus className="h-4 w-4" />Add a person</button>
              </div>
            </div>
          </div>
        )}
        {at === 6 && (
          <div>
            <Question title="All good?" sub="Tap a row to change it." />
            <dl className="overflow-hidden rounded-[12px] border border-foreground/15">
              {([
                [0, "Contact", `${f.name} (${f.contactRole}) · ${f.status === "lead" ? "Lead" : "Client"}`],
                [1, "Reach", [f.email, f.phone].filter(Boolean).join(" · ")],
                [2, "Business", [f.company, f.industry, f.source].filter(Boolean).join(" · ")],
                [3, "Tax", [f.gstin && `GSTIN ${f.gstin}`, f.pan && `PAN ${f.pan}`].filter(Boolean).join(" · ") || "Not added"],
                [3, "Billing", `${[f.line, f.city, f.state, f.pin].filter(Boolean).join(", ")} · ${f.currency} · ${f.paymentTerms}`],
                [4, "Portal", f.portal.enabled ? `Link made on save · ${f.portal.permissions.length} of ${portalPermissions.length} permissions` : "Off"],
                [5, "Notes", f.notes.trim() || (f.contacts.length ? `${f.contacts.length} more people` : "None")],
              ] as const).map(([step, k, v]) => (
                <button key={k} type="button" onClick={() => setAt(step)} className="flex w-full items-start justify-between gap-4 border-b border-[var(--hairline)] px-4 py-3 text-left transition-colors last:border-0 hover:bg-foreground/[0.04]">
                  <dt className="type-subhead shrink-0 text-muted-foreground">{k}</dt><dd className="type-callout min-w-0 text-right font-medium">{v}</dd>
                </button>
              ))}
            </dl>
          </div>
        )}
      </StepBody>
      </div>
    </Modal>
  );
}

/** Portal preferences saved with the local client profile. */
export function PortalSettings({ value: p, onChange, who }: { value: PortalAccess; onChange: (p: PortalAccess) => void; who?: { clientId?: string | undefined; name: string; company: string; city?: string | undefined } }) {
  const set = <K extends keyof PortalAccess>(k: K, v: PortalAccess[K]) => onChange({ ...p, [k]: v });
  const togglePerm = (id: PortalPermission) => set("permissions", p.permissions.includes(id) ? p.permissions.filter((x) => x !== id) : [...p.permissions, id]);
  return (
    <div className="space-y-4">
      <div className="form-field flex items-center justify-between gap-3 px-4 py-3">
        <span className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-[8px] bg-foreground/[0.06]"><KeyRound className="h-4 w-4" /></span>
          <span><span className="type-callout block font-semibold">Client portal</span><span className="type-footnote block text-muted-foreground">{p.enabled ? "No password. They open a link and you allow their device." : "Off. You can turn it on later."}</span></span></span>
        <Switch on={p.enabled} onChange={(v) => set("enabled", v)} label="Client portal" />
      </div>
      {p.enabled && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <Label label="Portal contact email"><input type="email" value={p.email} onChange={(e) => set("email", e.target.value)} className={fieldCls} /></Label>
          <Panel title="What they can do" right={<span className="type-footnote text-muted-foreground">{p.permissions.length} of {portalPermissions.length}</span>}>
            <ul className="divide-y divide-[var(--hairline)]">
              {portalPermissions.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="type-callout block font-medium">{x.label}</span><span className="type-footnote block truncate text-muted-foreground">{x.hint}</span></span><Switch on={p.permissions.includes(x.id)} onChange={() => togglePerm(x.id)} label={x.label} /></li>
              ))}
            </ul>
          </Panel>
          {who && <WelcomeKitPanel kit={p.welcome} onChange={(k) => set("welcome", k)} who={who} />}
        </motion.div>
      )}
    </div>
  );
}
