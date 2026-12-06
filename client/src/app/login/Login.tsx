"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState, useTransition } from "react";
import { requestPasswordReset, signIn, signInWithGoogle } from "@/app/auth/actions";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton } from "@/components/auth/Auth";
import { VerifyCode } from "@/components/auth/VerifyCode";

export default function Login({ next, invalidLink, google }: { next: string; invalidLink: boolean; google: boolean }) {
  const [reset, setReset] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(invalidLink ? "This sign-in link is invalid or expired. You can sign in or request a new password reset link below." : "");
  const [sent, setSent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();

  function submit() {
    setError("");
    setSent(false);
    start(async () => {
      const result = reset ? await requestPasswordReset(email) : await signIn(email, password, next);
      if (result.error) setError(result.error);
      else setSent(true);
      if ("unconfirmed" in result && result.unconfirmed) {
        setPassword("");
        setConfirming(true);
      }
    });
  }

  function toggleReset() {
    setReset(!reset);
    setSent(false);
    setError("");
    setPassword("");
  }

  if (confirming) {
    return (
      <AuthShell title="Confirm your email" sub={<>Enter the 6-digit code we emailed to {email.trim()}. Codes expire, so send a new one if yours is old.</>}>
        <VerifyCode email={email.trim()} next={next} justSent={false} />
        <button type="button" onClick={() => { setConfirming(false); setError(""); }} className="type-subhead mt-4 block w-full text-center text-muted-foreground hover:text-foreground">Back to sign in</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={reset ? "Reset your password" : "Welcome back"}
      sub={reset ? "Enter the email address for your Quicklee account." : "Sign in to your workspace or client portal."}
      footer={reset ? undefined : <>New here? <Link href="/signup" className="font-semibold text-foreground underline-offset-4 hover:underline">Create an account</Link></>}>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex flex-col gap-4">
        <Field label="Email"><Input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" /></Field>
        {!reset && <Field label="Password">
          <PasswordInput required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>}
        {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
        {sent && <p role="status" className="type-subhead text-muted-foreground">If an account exists for this email, we’ll send it a password reset link.</p>}
        <PrimaryButton disabled={busy}>{busy ? "Please wait…" : <>{reset ? "Send reset link" : "Sign in"} <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
        <button type="button" disabled={busy} onClick={toggleReset} className="type-subhead self-center text-muted-foreground hover:text-foreground">{reset ? "Back to sign in" : "Forgot password?"}</button>
      </form>
      {google && !reset && <><OrLine /><GoogleButton disabled={busy} onClick={() => {
        setError("");
        start(async () => {
          const result = await signInWithGoogle(next);
          setError(result.error);
        });
      }} /></>}
    </AuthShell>
  );
}
