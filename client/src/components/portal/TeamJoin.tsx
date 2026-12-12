"use client";

import Link from "next/link";
import { ArrowRight, Check, LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { acceptInviteAction } from "@/app/actions/team-invites";
import { signInWithGoogle, signOut, signUpTeammate } from "@/app/auth/actions";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton, passwordScore } from "@/components/auth/Auth";
import { VerifyCode } from "@/components/auth/VerifyCode";
import { roles, type Role } from "@/data/team";

type Invite = { studio: string; name: string; email: string; role: string; inviter: string | null };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const roleLabel = (r: string) => (r in roles ? roles[r as Role].label : "Teammate");

/**
 * /join/<token>: a teammate's invite. Signed out → create an account (email fixed to the one
 * invited) or sign in. Signed in with the invited email → Join. Any other account → sign out
 * and come back with the right one.
 */
export function TeamJoin({ token, invite, signedIn, google }: { token: string; invite: Invite; signedIn: { email: string; client: boolean } | null; google: boolean }) {
  const join = `/join/${token}`;
  const studio = invite.studio || "your team";
  const by = invite.inviter ? `${invite.inviter} invited you` : "You're invited";
  const sub = <>{by} to join <b className="text-foreground">{studio}</b> on Quicklee as <b className="text-foreground">{roleLabel(invite.role)}</b>.</>;
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  if (signedIn && same(signedIn.email, invite.email) && !signedIn.client) {
    return (
      <AuthShell title={`Join ${studio}`} sub={sub}>
        <ul className="type-subhead mb-8 space-y-3">
          <li className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />You'll see the projects and sections {invite.inviter?.split(" ")[0] || "the owner"} gave you.</li>
          <li className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Signed in as {signedIn.email}.</li>
        </ul>
        {error && <p role="alert" className="type-footnote mb-4 rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
        <PrimaryButton type="button" disabled={busy} onClick={() => { setError(""); start(async () => { const r = await acceptInviteAction(token); if (r?.error) setError(r.error); }); }}>
          {busy ? "Joining…" : <>Join {studio} <ArrowRight className="h-4 w-4" /></>}
        </PrimaryButton>
      </AuthShell>
    );
  }

  if (signedIn) {
    return (
      <AuthShell title="Use the invited email" sub={<>This invite is for <b className="text-foreground">{invite.email}</b>, but you're signed in as {signedIn.email}. Sign out, then sign in or create an account with {invite.email}.</>}>
        {error && <p role="alert" className="type-footnote mb-4 text-destructive">{error}</p>}
        <PrimaryButton type="button" disabled={busy} onClick={() => start(async () => { const r = await signOut(join); if (r?.error) setError(r.error); })}>
          <LogOut className="h-4 w-4" />{busy ? "Signing out…" : "Sign out and continue"}
        </PrimaryButton>
      </AuthShell>
    );
  }

  return <CreateAccount token={token} join={join} invite={invite} sub={sub} google={google} />;
}

function CreateAccount({ join, invite, sub, google }: { token: string; join: string; invite: Invite; sub: React.ReactNode; google: boolean }) {
  const [f, setF] = useState({ name: invite.name, password: "", agree: false });
  const [error, setError] = useState("");
  const [exists, setExists] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, start] = useTransition();
  const score = passwordScore(f.password);
  const ok = f.name.trim().length > 1 && f.password.length >= 8 && f.agree;
  const login = `/login?next=${encodeURIComponent(join)}`;

  if (sent) {
    return (
      <AuthShell title="Check your email" sub={`Enter the 6-digit code we sent to ${invite.email}. You'll come straight back here to join.`}>
        <VerifyCode email={invite.email} next={join} />
      </AuthShell>
    );
  }

  const submit = () => {
    setError("");
    setExists(false);
    start(async () => {
      const r = await signUpTeammate({ name: f.name, email: invite.email, password: f.password, agree: f.agree, join });
      if ("exists" in r && r.exists) { setExists(true); setError(r.error); }
      else if (r.error) setError(r.error);
      else { setF((v) => ({ ...v, password: "" })); setSent(true); }
    });
  };

  return (
    <AuthShell title="Join your team" sub={sub}
      footer={<>Already have an account with {invite.email}? <Link href={login} className="font-semibold text-foreground underline-offset-4 hover:underline">Sign in</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); if (ok && !busy) submit(); }} className="flex flex-col gap-4">
        <Field label="Full name"><Input autoComplete="name" maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Work email" hint="The address you were invited with"><Input type="email" value={invite.email} readOnly aria-readonly className="opacity-70" /></Field>
        <Field label="Password" hint="At least 8 characters">
          <PasswordInput autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="Create a password" />
          <span className="mt-2 flex gap-1" aria-label={`Strength ${score} of 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < score ? (score < 2 ? "bg-destructive" : score < 3 ? "bg-[oklch(0.78_0.15_70)]" : "bg-primary") : "bg-foreground/10"}`} />)}</span>
        </Field>
        <label className="type-subhead flex cursor-pointer items-start gap-3 text-muted-foreground">
          <button type="button" role="checkbox" aria-checked={f.agree} onClick={() => setF({ ...f, agree: !f.agree })} className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[6px] ${f.agree ? "bg-ink text-ink-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]"}`}>{f.agree && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</button>
          I agree to the Terms and Privacy Policy.
        </label>
        {error && <p role="alert" className="type-footnote rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}{exists && <> <Link href={login} className="font-semibold underline underline-offset-2">Sign in</Link></>}</p>}
        <PrimaryButton disabled={!ok || busy}>{busy ? "Creating account…" : <>Create account <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
      </form>
      {google && <><OrLine /><GoogleButton disabled={busy} onClick={() => { setError(""); start(async () => { const r = await signInWithGoogle(join); setError(r.error); }); }} /></>}
    </AuthShell>
  );
}
