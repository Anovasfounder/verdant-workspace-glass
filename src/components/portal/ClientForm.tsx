import { motion } from "framer-motion";
import { WelcomeKitPanel } from "./WelcomeKit";
import { ArrowLeft, ArrowRight, Check, Copy, Eye, EyeOff, KeyRound, Link2, Mail, MessageCircle, Plus, RefreshCw, ShieldCheck, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { portalPermissions, type ClientProfile, type ClientDetails, type ClientStatus, type PortalAccess, type PortalPermission } from "@/data/clients";
import type { Tint } from "@/data/home";
import { uid } from "@/lib/store";
import { Chips, GhostBtn, InkBtn, Label, Modal, Panel, StepBody, StepRail, areaCls, fieldCls } from "./Forms";
import { Switch } from "./Widgets";

/* ---------------- helpers (exported for tests) ---------------- */
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
/** Readable temporary password: two words, two digits and a symbol. */
export function tempPassword(rand = Math.random) {
  const words = ["Maple", "River", "Cedar", "Lotus", "Amber", "Coral", "Falcon", "Mango", "Pebble", "Saffron", "Tulsi", "Monsoon"];
  const pick = () => words[Math.floor(rand() * words.length)]!;
  return `${pick()}-${pick()}${Math.floor(rand() * 90 + 10)}!`;
}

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

const steps = ["Contact", "Business & billing", "Portal access", "Review"];

/** Create a client in four steps: who they are, how they're billed, their portal login, then review. */
export function ClientForm({ onClose, onAdd }: { onClose: () => void; onAdd: (c: ClientProfile) => void }) {
  const [at, setAt] = useState(0);
  const [f, setF] = useState<Form>({
    name: "", contactRole: "Owner", company: "", email: "", phone: "", whatsapp: "", sameWa: true, city: "", website: "",
    industry: "", source: "Referral", status: "active", contacts: [], notes: "", tags: [],
    gstin: "", pan: "", line: "", state: "Maharashtra", pin: "", currency: "INR", paymentTerms: "Net 7", preferredChannel: "WhatsApp",
    portal: { enabled: true, email: "", password: tempPassword(), mustChange: true, twoFactor: false, permissions: ["projects", "approve", "revisions", "documents", "payments", "messages"], status: "not-invited", invitedVia: "email" },
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const emailOk = /^\S+@\S+\.\S+$/.test(f.email.trim());
  const gstOk = !f.gstin || GSTIN_RE.test(f.gstin);
  const panOk = !f.pan || PAN_RE.test(f.pan);
  const pinOk = !f.pin || /^\d{6}$/.test(f.pin);
  const portalEmail = f.portal.email || f.email;
  const valid = [!!f.name.trim() && !!f.company.trim() && emailOk, gstOk && panOk && pinOk, !f.portal.enabled || (/^\S+@\S+\.\S+$/.test(portalEmail) && f.portal.password.length >= 8 && f.portal.permissions.length > 0), true];
  const hint = ["Name, company and a valid email are needed", "Check GSTIN (15 chars), PAN (10 chars) and PIN (6 digits)", "Portal needs an email, an 8+ character password and one permission", ""][at];

  const save = () => {
    const c: ClientProfile = {
      id: uid("c"), name: f.name.trim(), company: f.company.trim(), email: f.email.trim(), phone: f.phone.trim(), city: f.city.trim(), status: f.status,
      tint: tints[Math.floor(Math.random() * 4)]!, since: "Dec 2026", billed: 0, outstanding: 0,
      contacts: [{ name: f.name.trim(), role: f.contactRole || "Primary contact" }, ...f.contacts.filter((x) => x.name.trim())],
      tags: [...new Set([f.status === "lead" ? "Lead" : "Client", ...(f.industry ? [f.industry] : []), ...f.tags])], notes: f.notes.trim() || "Added just now.",
      chat: [], updates: [{ id: "n", text: f.portal.enabled ? `Client profile created · portal invite sent by ${f.portal.invitedVia}` : "Client profile created", time: "Just now", kind: "project" }],
      details: { contactRole: f.contactRole, whatsapp: f.sameWa ? f.phone : f.whatsapp, website: f.website, industry: f.industry, source: f.source, gstin: f.gstin, pan: f.pan, address: { line: f.line, city: f.city, state: f.state, pin: f.pin }, currency: f.currency, paymentTerms: f.paymentTerms, preferredChannel: f.preferredChannel },
      portal: { ...f.portal, email: portalEmail.trim(), status: f.portal.enabled ? "invited" : "not-invited" },
    };
    onAdd(c);
  };

  return (
    <Modal wide label="Add a client" onClose={onClose} icon={<UserPlus className="h-5 w-5" />} title="Add a client" sub={f.company || "Profile, billing details and their portal login"}
      footer={<>
        <GhostBtn onClick={() => (at ? setAt(at - 1) : onClose())}><ArrowLeft className="h-4 w-4" />{at ? "Back" : "Cancel"}</GhostBtn>
        <span className="type-footnote ml-2 mr-auto hidden truncate text-muted-foreground sm:block">{!valid[at] && hint}</span>
        {at === steps.length - 1 ? <InkBtn onClick={save}><Check className="h-4 w-4" />{f.portal.enabled ? "Save & send invite" : "Save client"}</InkBtn> : <InkBtn disabled={!valid[at]} onClick={() => setAt(at + 1)}>Next<ArrowRight className="h-4 w-4" /></InkBtn>}
      </>}>
      <StepRail steps={steps} at={at} onPick={setAt} />
      <StepBody k={at}>
        {at === 0 && (
          <div className="space-y-4">
            <Label label="This is a"><Chips items={[{ id: "active" as ClientStatus, label: "Client" }, { id: "lead" as ClientStatus, label: "Lead" }]} value={f.status} onChange={(v) => set("status", v)} /></Label>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
              <Label label="Contact name"><input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Asha Rao" className={fieldCls} /></Label>
              <Label label="Their role"><input value={f.contactRole} onChange={(e) => set("contactRole", e.target.value)} placeholder="Owner, Marketing head…" className={fieldCls} /></Label>
              <Label label="Company"><input value={f.company} onChange={(e) => set("company", e.target.value)} placeholder="Asha Foods" className={fieldCls} /></Label>
              <Label label="Website" hint="Optional"><input value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="ashafoods.in" className={fieldCls} /></Label>
              <Label label="Email"><input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="asha@ashafoods.in" className={fieldCls} /></Label>
              <Label label="Phone"><input type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98200 11223" className={fieldCls} /></Label>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-foreground/[0.035] px-4 py-2.5"><span className="type-subhead">WhatsApp is the same number</span><Switch on={f.sameWa} onChange={(v) => set("sameWa", v)} label="WhatsApp same as phone" /></div>
            {!f.sameWa && <Label label="WhatsApp"><input type="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="+91 …" className={fieldCls} /></Label>}
            <Label label="Industry"><Chips items={industries} value={f.industry} onChange={(v) => set("industry", v)} /></Label>
            <Label label="How they found you"><Chips items={sources} value={f.source} onChange={(v) => set("source", v)} /></Label>
            <Panel title="Other people at the company" right={<button type="button" onClick={() => set("contacts", [...f.contacts, { name: "", role: "" }])} className="type-footnote flex items-center gap-1 font-medium"><Plus className="h-3.5 w-3.5" />Add person</button>}>
              {f.contacts.length ? f.contacts.map((p, k) => (
                <div key={k} className="mb-2 flex gap-2 last:mb-0">
                  <input value={p.name} onChange={(e) => set("contacts", f.contacts.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} placeholder="Name" aria-label="Name" className={fieldCls} />
                  <input value={p.role} onChange={(e) => set("contacts", f.contacts.map((x, j) => (j === k ? { ...x, role: e.target.value } : x)))} placeholder="Role" aria-label="Role" className={fieldCls} />
                  <button type="button" aria-label="Remove person" onClick={() => set("contacts", f.contacts.filter((_, j) => j !== k))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"><X className="h-4 w-4" /></button>
                </div>
              )) : <p className="type-footnote text-muted-foreground">Add operations, accounts or marketing contacts.</p>}
            </Panel>
            <Label label="Notes" hint="Only your team sees these"><textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Prefers WhatsApp. Pays after a reminder…" className={areaCls} /></Label>
          </div>
        )}
        {at === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
              <Label label="GSTIN" hint={f.gstin && !gstOk ? <span className="text-destructive">15 characters, e.g. 27ABCDE1234F1Z5</span> : "Optional"}><input value={f.gstin} maxLength={15} onChange={(e) => set("gstin", e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="27ABCDE1234F1Z5" className={`${fieldCls} font-mono uppercase`} /></Label>
              <Label label="PAN" hint={f.pan && !panOk ? <span className="text-destructive">10 characters, e.g. ABCDE1234F</span> : "Optional"}><input value={f.pan} maxLength={10} onChange={(e) => set("pan", e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="ABCDE1234F" className={`${fieldCls} font-mono uppercase`} /></Label>
            </div>
            <Panel title="Billing address">
              <div className="space-y-3">
                <Label label="Street"><input value={f.line} onChange={(e) => set("line", e.target.value)} placeholder="Unit 4, Baner Road" className={fieldCls} /></Label>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
                  <Label label="City"><input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Pune" className={fieldCls} /></Label>
                  <Label label="State"><select value={f.state} onChange={(e) => set("state", e.target.value)} className={fieldCls}>{states.map((s) => <option key={s}>{s}</option>)}</select></Label>
                  <Label label="PIN" hint={f.pin && !pinOk ? <span className="text-destructive">6 digits</span> : undefined}><input inputMode="numeric" maxLength={6} value={f.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, ""))} placeholder="411045" className={fieldCls} /></Label>
                </div>
              </div>
            </Panel>
            <Label label="Currency"><Chips items={["INR", "USD", "EUR", "GBP"] as const} value={f.currency} onChange={(v) => set("currency", v)} /></Label>
            <Label label="Payment terms"><Chips items={["Due on receipt", "Net 7", "Net 15", "Net 30"]} value={f.paymentTerms} onChange={(v) => set("paymentTerms", v)} /></Label>
            <Label label="Best way to reach them"><Chips items={["WhatsApp", "Email", "Phone", "Client portal"]} value={f.preferredChannel} onChange={(v) => set("preferredChannel", v)} /></Label>
          </div>
        )}
        {at === 2 && <PortalSettings value={{ ...f.portal, email: portalEmail }} onChange={(p) => set("portal", p)} showInvite who={{ name: f.name, company: f.company, city: f.city }} />}
        {at === 3 && (
          <Panel>
            <dl className="divide-y divide-[var(--hairline)]">
              {([
                [0, "Contact", `${f.name} (${f.contactRole}) · ${f.company}`],
                [0, "Reach", [f.email, f.phone].filter(Boolean).join(" · ")],
                [0, "Industry & source", [f.industry || "—", f.source].join(" · ")],
                [1, "Tax", [f.gstin && `GSTIN ${f.gstin}`, f.pan && `PAN ${f.pan}`].filter(Boolean).join(" · ") || "Not added"],
                [1, "Billing", `${[f.line, f.city, f.state, f.pin].filter(Boolean).join(", ")} · ${f.currency} · ${f.paymentTerms}`],
                [2, "Portal", f.portal.enabled ? `${portalEmail} · ${f.portal.permissions.length} permissions · invite by ${f.portal.invitedVia}` : "Off"],
              ] as const).map(([step, k, v]) => (
                <button key={k} type="button" onClick={() => setAt(step)} className="flex w-full items-start justify-between gap-4 rounded-[14px] px-2 py-2.5 text-left hover:bg-foreground/[0.04]">
                  <dt className="type-footnote shrink-0 text-muted-foreground">{k}</dt><dd className="type-subhead min-w-0 text-right font-medium">{v}</dd>
                </button>
              ))}
            </dl>
          </Panel>
        )}
      </StepBody>
    </Modal>
  );
}

/**
 * Client portal login: on/off, login email, a temporary password (show, copy, regenerate),
 * security options and what the client may do. Used in Add client and the client's Portal tab.
 */
export function PortalSettings({ value: p, onChange, showInvite, who }: { value: PortalAccess; onChange: (p: PortalAccess) => void; showInvite?: boolean; who?: { clientId?: string | undefined; name: string; company: string; city?: string | undefined } }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof PortalAccess>(k: K, v: PortalAccess[K]) => onChange({ ...p, [k]: v });
  const togglePerm = (id: PortalPermission) => set("permissions", p.permissions.includes(id) ? p.permissions.filter((x) => x !== id) : [...p.permissions, id]);
  const copy = () => { navigator.clipboard?.writeText(`Login: ${p.email}\nPassword: ${p.password}`).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-foreground/[0.035] px-4 py-3">
        <span className="flex items-center gap-3"><span className="metal grid h-10 w-10 place-items-center rounded-[14px]"><KeyRound className="h-4 w-4" /></span>
          <span><span className="type-subhead block font-semibold">Client portal</span><span className="type-footnote block text-muted-foreground">They sign in to see progress, approve work and pay</span></span></span>
        <Switch on={p.enabled} onChange={(v) => set("enabled", v)} label="Client portal access" />
      </div>
      {p.enabled && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <Panel title="Login credentials" right={<button type="button" onClick={copy} className="type-footnote flex items-center gap-1 font-medium">{copied ? <><Check className="h-3.5 w-3.5" />Copied</> : <><Copy className="h-3.5 w-3.5" />Copy both</>}</button>}>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
              <Label label="Login email"><input type="email" value={p.email} onChange={(e) => set("email", e.target.value)} className={fieldCls} /></Label>
              <Label label="Temporary password" hint={p.password.length < 8 ? <span className="text-destructive">8+ characters</span> : undefined}>
                <span className="relative block">
                  <input type={show ? "text" : "password"} value={p.password} onChange={(e) => set("password", e.target.value)} className={`${fieldCls} pr-20 font-mono`} />
                  <span className="absolute right-1 top-1/2 flex -translate-y-1/2">
                    <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:text-foreground">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                    <button type="button" onClick={() => { set("password", tempPassword()); setShow(true); }} aria-label="New password" className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:text-foreground"><RefreshCw className="h-4 w-4" /></button>
                  </span>
                </span>
              </Label>
            </div>
            <ul className="mt-3 divide-y divide-[var(--hairline)]">
              <li className="flex items-center justify-between gap-3 py-2.5"><span><span className="type-subhead block font-medium">Change password on first sign-in</span><span className="type-footnote block text-muted-foreground">Recommended for shared passwords</span></span><Switch on={p.mustChange} onChange={(v) => set("mustChange", v)} label="Must change password" /></li>
              <li className="flex items-center justify-between gap-3 py-2.5"><span><span className="type-subhead block font-medium">Two-step verification</span><span className="type-footnote block text-muted-foreground">One-time code by email at sign-in</span></span><Switch on={p.twoFactor} onChange={(v) => set("twoFactor", v)} label="Two-step verification" /></li>
            </ul>
          </Panel>
          <Panel title="What they can do" right={<span className="type-footnote text-muted-foreground">{p.permissions.length} of {portalPermissions.length}</span>}>
            <ul className="divide-y divide-[var(--hairline)]">
              {portalPermissions.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="type-subhead block font-medium">{x.label}</span><span className="type-footnote block truncate text-muted-foreground">{x.hint}</span></span><Switch on={p.permissions.includes(x.id)} onChange={() => togglePerm(x.id)} label={x.label} /></li>
              ))}
            </ul>
          </Panel>
          {who && <WelcomeKitPanel kit={p.welcome} onChange={(k) => set("welcome", k)} who={who} />}
          {showInvite && (
            <Label label="Send the invite by">
              <Chips items={[{ id: "email" as const, label: <><Mail className="h-3.5 w-3.5" />Email</> }, { id: "whatsapp" as const, label: <><MessageCircle className="h-3.5 w-3.5" />WhatsApp</> }, { id: "link" as const, label: <><Link2 className="h-3.5 w-3.5" />Copy link</> }]} value={p.invitedVia ?? "email"} onChange={(v) => set("invitedVia", v)} />
            </Label>
          )}
          <p className="type-footnote flex items-start gap-2 text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Demo: the client can sign in on the login screen under “I'm a client” with these details.</p>
        </motion.div>
      )}
    </div>
  );
}
