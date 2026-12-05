"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, Check, Mail, User } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { completeGoogleSignup, signInWithGoogle, signUp } from "@/app/auth/actions";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton, passwordScore } from "@/components/auth/Auth";
import { Segmented } from "@/components/portal/Widgets";


type Kind = "freelancer" | "agency";
const services = ["Web design", "Development", "E-commerce", "Branding", "UI/UX", "Mobile apps", "SEO", "Marketing", "Content"];
const sizes = ["2–5", "6–15", "16–50", "50+"];

type SignupProps = {
  googleEnabled?: boolean;
  googleAccount?: { id: string; name: string; email: string; next: string };
};

export default function Signup({ googleEnabled, googleAccount }: SignupProps) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [f, setF] = useState({ name: googleAccount?.name ?? "", email: googleAccount?.email ?? "", password: "", agree: false, kind: null as Kind | null, workspace: "", size: sizes[0]!, services: [] as string[] });
  const set = (p: Partial<typeof f>) => setF((v) => ({ ...v, ...p }));
  const steps = ["Account", "You are", "Workspace"];
  const go = (n: number) => { setError(""); setDir(n > step ? 1 : -1); setStep(n); };
  const score = passwordScore(f.password);
  const okAccount = f.name.trim().length > 1 && f.agree && (!!googleAccount || (/^\S+@\S+\.\S+$/.test(f.email) && f.password.length >= 8));
  const okWorkspace = f.workspace.trim().length > 1;
  const done = step === steps.length;

  const finish = () => {
    setError("");
    start(async () => {
      if (googleAccount) {
        const result = await completeGoogleSignup(f, googleAccount.id, googleAccount.next);
        setError(result.error);
        return;
      }
      const result = await signUp(f);
      if (result.error) setError(result.error);
      else {
        set({ password: "" });
        go(steps.length);
        toast("Already have an account?", {
          description: "Sign in or use Forgot password to get back into your workspace.",
          action: <Link href="/login" className="type-subhead ml-auto shrink-0 rounded-full bg-ink px-3 py-1.5 font-medium text-ink-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">Sign in</Link>,
        });
      }
    });
  };
  const next = () => (step === steps.length - 1 ? finish() : go(step + 1));

  function continueWithGoogle() {
    setError("");
    start(async () => {
      const result = await signInWithGoogle("");
      setError(result.error);
    });
  }

  const titles = [
    googleAccount
      ? ["Finish setting up your account", `Signed in with Google as ${googleAccount.email}.`]
      : ["Create your account", "Free while we're in early access. No card needed."],
    ["How will you use Quicklee?", "This sets up the right workspace. You can switch later."],
    [f.kind === "agency" ? "Set up your agency" : "Set up your studio", "Clients see this name on proposals, invoices and their portal."],
  ] as const;
  const [title, sub] = done ? ["Continue to your workspace", "New accounts need email confirmation."] : titles[step]!;

  return (
    <AuthShell title={title} sub={sub} footer={step === 0 && !googleAccount ? <>Already have an account? <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in</Link></> : undefined}>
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
            <form onSubmit={(e) => { e.preventDefault(); if (okAccount && !busy) next(); }} className="flex flex-col gap-4">
              <Field label="Full name"><Input autoComplete="name" maxLength={120} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Arjun Mehta" /></Field>
              {!googleAccount && <>
                <Field label="Work email"><Input type="email" autoComplete="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@studio.com" /></Field>
                <Field label="Password" hint="At least 8 characters">
                  <PasswordInput autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} placeholder="Create a password" />
                  <span className="mt-2 flex gap-1" aria-label={`Strength ${score} of 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < score ? (score < 2 ? "bg-destructive" : score < 3 ? "bg-[oklch(0.78_0.15_70)]" : "bg-primary") : "bg-foreground/10"}`} />)}</span>
                </Field>
              </>}
              <label className="type-subhead flex cursor-pointer items-start gap-3 text-muted-foreground">
                <button type="button" role="checkbox" aria-checked={f.agree} onClick={() => set({ agree: !f.agree })} className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[6px] ${f.agree ? "bg-ink text-ink-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]"}`}>{f.agree && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
                I agree to the Terms and Privacy Policy.
              </label>
              <PrimaryButton disabled={!okAccount || busy}>Continue <ArrowRight className="h-4 w-4" /></PrimaryButton>
              {googleEnabled && <div>
                <OrLine />
                {error && <p role="alert" className="type-subhead mb-3 text-destructive">{error}</p>}
                <GoogleButton disabled={busy} onClick={continueWithGoogle} />
              </div>}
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
            <form onSubmit={(e) => { e.preventDefault(); if (okWorkspace && !busy) next(); }} className="flex flex-col gap-5">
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
              {error && <p role="alert" className="type-subhead text-destructive">{error}</p>}
              <Nav onBack={() => go(1)} onNext={next} ok={okWorkspace} submit last busy={busy} />
            </form>
          )}

          {done && (
            <div className="flex flex-col items-center gap-6 text-center">
              <motion.span aria-hidden initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="metal grid h-24 w-24 place-items-center rounded-[30px] text-foreground"><Mail className="h-11 w-11" /></motion.span>
              <p className="type-callout text-muted-foreground">If this is a new account, look for a confirmation link at <strong className="font-semibold text-foreground">{f.email.trim()}</strong>.</p>
              <p className="type-subhead text-muted-foreground">Already registered? <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in</Link> or use Forgot password on the sign-in page.</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
}

function Nav({ onBack, onNext, ok, submit, last, busy = false }: { onBack: () => void; onNext: () => void; ok: boolean; submit?: boolean; last?: boolean; busy?: boolean }) {
  return (
    <div className="mt-3 flex gap-2">
      <button type="button" disabled={busy} onClick={onBack} aria-label="Back" className="gloss-btn grid h-12 w-12 shrink-0 place-items-center rounded-full disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
      <PrimaryButton type={submit ? "submit" : "button"} disabled={!ok || busy} onClick={submit ? undefined : onNext}>{busy ? "Creating account…" : <>{last ? "Create workspace" : "Continue"} <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
    </div>
  );
}
