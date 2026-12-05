import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, Check, Plus, User, X } from "lucide-react";
import { useState } from "react";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton, passwordScore } from "@/components/auth/Auth";
import { Segmented } from "@/components/portal/Widgets";
import { roleOrder, roles, type Role } from "@/data/team";
import { createWorkspace } from "@/lib/session";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create your account · Quicklee" },
      { name: "description", content: "Set up a workspace for yourself as a freelancer, or for your agency and team." },
      { property: "og:title", content: "Create your account · Quicklee" },
      { property: "og:description", content: "Set up a workspace for yourself as a freelancer, or for your agency and team." },
    ],
  }),
  component: Signup,
});

type Kind = "freelancer" | "agency";
const services = ["Web design", "Development", "E-commerce", "Branding", "UI/UX", "Mobile apps", "SEO", "Marketing", "Content"];
const sizes = ["2–5", "6–15", "16–50", "50+"];

function Signup() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [f, setF] = useState({ name: "", email: "", password: "", agree: false, kind: null as Kind | null, workspace: "", size: "2–5", services: [] as string[], invites: [{ email: "", role: "manager" as Role }] });
  const set = (p: Partial<typeof f>) => setF((v) => ({ ...v, ...p }));
  const steps = f.kind === "agency" ? ["Account", "You are", "Workspace", "Team"] : ["Account", "You are", "Workspace"];
  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); };
  const score = passwordScore(f.password);
  const okAccount = f.name.trim().length > 1 && /^\S+@\S+\.\S+$/.test(f.email) && f.password.length >= 8 && f.agree;
  const okWorkspace = f.workspace.trim().length > 1;
  const done = step === steps.length;

  const finish = () => {
    createWorkspace({ name: f.name.trim(), email: f.email.trim(), kind: f.kind!, workspace: f.workspace.trim(), teamSize: f.kind === "agency" ? f.size : undefined, services: f.services, invites: f.kind === "agency" ? f.invites : [] });
    go(steps.length);
  };
  const next = () => (step === steps.length - 1 ? finish() : go(step + 1));

  const titles = [
    ["Create your account", "Free while we're in early access. No card needed."],
    ["How will you use Quicklee?", "This sets up the right workspace. You can switch later."],
    [f.kind === "agency" ? "Set up your agency" : "Set up your studio", "Clients see this name on proposals, invoices and their portal."],
    ["Invite your team", "Pick a role for each person. You can fine-tune what they see later in Team."],
  ] as const;
  const [title, sub] = done ? ["You're all set", "Your workspace is ready."] : titles[step]!;

  return (
    <AuthShell title={title} sub={sub} footer={step === 0 ? <>Already have an account? <Link to="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in</Link></> : undefined}>
      {!done && (
        <ol className="mb-7 flex items-center gap-2" aria-label="Progress">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 flex-col gap-1.5">
              <span className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]"><motion.span className="bg-progress block h-full rounded-full" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.4 }} /></span>
              <span className={`type-footnote ${i === step ? "font-semibold" : "text-muted-foreground"}`}>{s}</span>
            </li>
          ))}
        </ol>
      )}
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div key={step} custom={dir} initial={{ opacity: 0, x: 24 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 * dir }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
          {step === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); if (okAccount) next(); }} className="flex flex-col gap-4">
              <Field label="Full name"><Input autoComplete="name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Arjun Mehta" /></Field>
              <Field label="Work email"><Input type="email" autoComplete="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@studio.com" /></Field>
              <Field label="Password" hint="At least 8 characters">
                <PasswordInput autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} placeholder="Create a password" />
                <span className="mt-2 flex gap-1" aria-label={`Strength ${score} of 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < score ? (score < 2 ? "bg-destructive" : score < 3 ? "bg-[oklch(0.78_0.15_70)]" : "bg-primary") : "bg-foreground/10"}`} />)}</span>
              </Field>
              <label className="type-subhead flex cursor-pointer items-start gap-3 text-muted-foreground">
                <button type="button" role="checkbox" aria-checked={f.agree} onClick={() => set({ agree: !f.agree })} className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[6px] ${f.agree ? "bg-ink text-ink-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]"}`}>{f.agree && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
                I agree to the Terms and Privacy Policy.
              </label>
              <PrimaryButton disabled={!okAccount}>Continue <ArrowRight className="h-4 w-4" /></PrimaryButton>
              <OrLine /><GoogleButton label="Sign up with Google" onClick={() => { set({ name: f.name || "Arjun Mehta", email: f.email || "arjun@gmail.com", password: "google-oauth", agree: true }); go(1); }} />
            </form>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              {([
                ["freelancer", User, "I'm a freelancer", "Just me. Leads, clients, projects, documents and payments in one place."],
                ["agency", Building2, "I run an agency", "A team. Everything a freelancer gets, plus members, roles, section access and project assignment."],
              ] as const).map(([k, Icon, label, hint]) => {
                const on = f.kind === k;
                return (
                  <motion.button key={k} type="button" whileTap={{ scale: 0.98 }} onClick={() => set({ kind: k })} aria-pressed={on}
                    className={`flex items-start gap-4 rounded-[26px] p-4 text-left transition-shadow ${on ? "bg-surface shadow-[0_0_0_2px_var(--primary),0_10px_30px_-18px_oklch(0.5_0.13_150/0.5)]" : "gloss-btn"}`}>
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[16px] ${on ? "bg-success text-primary-foreground" : "metal"}`}><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1"><span className="type-headline block">{label}</span><span className="type-subhead mt-1 block text-muted-foreground">{hint}</span></span>
                    <span className={`mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full ${on ? "bg-primary text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                  </motion.button>
                );
              })}
              <Nav onBack={() => go(0)} onNext={next} ok={!!f.kind} />
            </div>
          )}

          {step === 2 && (
            <form onSubmit={(e) => { e.preventDefault(); if (okWorkspace) next(); }} className="flex flex-col gap-5">
              <Field label={f.kind === "agency" ? "Agency name" : "Studio or business name"}><Input value={f.workspace} onChange={(e) => set({ workspace: e.target.value })} placeholder={f.kind === "agency" ? "Pixel & Co." : `${f.name.split(" ")[0] || "Your"} Studio`} /></Field>
              {f.kind === "agency" && <Field label="Team size"><Segmented id="signup-size" fill value={f.size} onChange={(v) => set({ size: v })} items={sizes.map((s) => ({ id: s, label: s }))} /></Field>}
              <div>
                <p className="type-subhead font-medium">What do you offer?</p>
                <p className="type-footnote text-muted-foreground">Pick any. Used for project types and templates.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {services.map((s) => { const on = f.services.includes(s); return (
                    <button key={s} type="button" onClick={() => set({ services: on ? f.services.filter((x) => x !== s) : [...f.services, s] })} aria-pressed={on}
                      className={`type-subhead flex h-9 items-center gap-1.5 rounded-full px-3.5 font-medium transition-colors ${on ? "bg-ink text-ink-foreground" : "capsule"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}{s}</button>); })}
                </div>
              </div>
              <Nav onBack={() => go(1)} onNext={next} ok={okWorkspace} submit last={f.kind !== "agency"} />
            </form>
          )}

          {step === 3 && f.kind === "agency" && (
            <div className="flex flex-col gap-3">
              {f.invites.map((inv, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input type="email" value={inv.email} onChange={(e) => set({ invites: f.invites.map((x, k) => (k === i ? { ...x, email: e.target.value } : x)) })} placeholder="teammate@agency.com" className="min-w-0 flex-1" />
                  <select value={inv.role} onChange={(e) => set({ invites: f.invites.map((x, k) => (k === i ? { ...x, role: e.target.value as Role } : x)) })} aria-label="Role"
                    className="capsule type-subhead h-12 w-[42%] shrink-0 rounded-full px-4 outline-none">{roleOrder.map((r) => <option key={r} value={r}>{roles[r].label}</option>)}</select>
                  {f.invites.length > 1 && <button type="button" aria-label="Remove" onClick={() => set({ invites: f.invites.filter((_, k) => k !== i) })} className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><X className="h-4 w-4" /></button>}
                </div>
              ))}
              <button type="button" onClick={() => set({ invites: [...f.invites, { email: "", role: "developer" }] })} className="type-subhead flex h-11 items-center justify-center gap-1.5 rounded-full font-medium text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--border)] hover:text-foreground"><Plus className="h-4 w-4" />Add another</button>
              <Nav onBack={() => go(2)} onNext={next} ok last nextLabel={f.invites.some((x) => x.email.includes("@")) ? "Send invites & finish" : "Skip for now"} />
            </div>
          )}

          {done && (
            <div className="flex flex-col items-center gap-6 text-center">
              <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="bg-success grid h-24 w-24 place-items-center rounded-[30px] text-primary-foreground shadow-[var(--shadow-success)]"><Check className="h-11 w-11" strokeWidth={3} /></motion.span>
              <p className="type-callout text-muted-foreground"><b className="text-foreground">{f.workspace}</b> is ready{f.kind === "agency" ? " with your team invites sent" : ""}. Add your first client and project from the workspace.</p>
              <PrimaryButton type="button" onClick={() => navigate({ to: "/" })}>Open my workspace <ArrowRight className="h-4 w-4" /></PrimaryButton>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
}

function Nav({ onBack, onNext, ok, submit, last, nextLabel }: { onBack: () => void; onNext: () => void; ok: boolean; submit?: boolean; last?: boolean; nextLabel?: string }) {
  return (
    <div className="mt-3 flex gap-2">
      <button type="button" onClick={onBack} aria-label="Back" className="gloss-btn grid h-12 w-12 shrink-0 place-items-center rounded-full"><ArrowLeft className="h-4 w-4" /></button>
      <PrimaryButton type={submit ? "submit" : "button"} disabled={!ok} onClick={submit ? undefined : onNext}>{nextLabel ?? (last ? "Create workspace" : "Continue")} <ArrowRight className="h-4 w-4" /></PrimaryButton>
    </div>
  );
}
