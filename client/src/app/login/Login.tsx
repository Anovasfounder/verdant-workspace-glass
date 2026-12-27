"use client";

import Link from "next/link";
import { isGiftPath } from "@/lib/identity";
import { ArrowRight } from "lucide-react";
import { useState, useTransition } from "react";
import { requestPasswordReset, signIn, signInWithGoogle } from "@/app/auth/actions";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton } from "@/components/auth/Auth";
import { VerifyCode } from "@/components/auth/VerifyCode";
import { SignInCode } from "@/components/auth/TwoFactor";

export default function Login({ next, reset: startReset, notice, google, code: startCode = false }: { next: string; reset: boolean; notice: "invalid-link" | "reset-link" | null; google: boolean; code?: boolean }) {
  const [code, setCode] = useState(startCode);
  const [reset, setReset] = useState(startReset);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(notice === "reset-link" ? "That reset link has expired or was already used. Enter your email and we’ll send a new one."
    : notice ? "This sign-in link is invalid or expired. You can sign in, or use Forgot password to reset your password." : "");
  const [sent, setSent] = useState<{ email: string; known: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();

  function submit() {
    setError("");
    const address = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(address)) return setError("Enter a valid email address.");
    start(async () => {
      if (reset) {
        const result = await requestPasswordReset(address);
        if (result.error) setError(result.error);
        else setSent({ email: address, known: "known" in result && result.known });
        return;
      }
      const result = await signIn(address, password, next);
      if (result.error) setError(result.error);
      if ("code" in result && result.code) {
        setPassword("");
        setCode(true);
      }
      if ("unconfirmed" in result && result.unconfirmed) {
        setPassword("");
        setConfirming(true);
      }
    });
  }

  function toggleReset() {
    setReset(!reset);
    setSent(null);
    setError("");
    setPassword("");
  }

  if (sent) {
    return (
      <AuthShell title="Check your email" sub={sent.known
        ? <>We emailed <strong className="text-foreground">{sent.email}</strong>. Open the link in that email on any device, or type its 6-digit code here. Check spam if you don’t see it.</>
        : <>If an account exists for <strong className="text-foreground">{sent.email}</strong>, a reset email is on its way. Open its link on any device, or type its 6-digit code here.</>}>
        <VerifyCode email={sent.email} recovery />
        <button type="button" onClick={() => setSent(null)} className="type-subhead mt-4 block w-full text-center text-muted-foreground hover:text-foreground">Use a different email</button>
        <button type="button" onClick={toggleReset} className="type-subhead mt-3 block w-full text-center text-muted-foreground hover:text-foreground">Back to sign in</button>
      </AuthShell>
    );
  }

  if (code) {
    return (
      <AuthShell title="Enter your code" sub="Your account has two-step sign-in (2FA) on. Enter the code from your authenticator app to finish signing in.">
        <SignInCode area="workspace" next={next} />
      </AuthShell>
    );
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
      sub={reset ? "Enter your account email and we’ll send you a way back in." : "Sign in to your workspace or client portal."}
      footer={reset ? undefined : <>New here? <Link href={isGiftPath(next) ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-semibold text-foreground underline-offset-4 hover:underline">Create an account</Link></>}>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex flex-col gap-4">
        <Field label="Email"><Input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" /></Field>
        {!reset && <Field label="Password">
          <PasswordInput required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>}
        {error && <p role="alert" className="type-footnote rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
        <PrimaryButton disabled={busy}>{busy ? "Please wait…" : <>{reset ? "Send reset email" : "Sign in"} <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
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
