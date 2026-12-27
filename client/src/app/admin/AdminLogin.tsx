"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { signInAdmin, signInAdminWithGoogle } from "@/app/auth/actions";
import { Field, GoogleButton, Input, Logo, OrLine, PasswordInput, PrimaryButton } from "@/components/auth/Auth";
import { SignInCode, TwoFactorSetup } from "@/components/auth/TwoFactor";

const notices: Record<string, string> = {
  "no-access": "This account doesn’t have admin access.",
  failed: "Google sign-in didn’t finish. Please try again.",
};

/** Sign-in for the founder console. One plain card, so it can't be mistaken for the workspace sign-in at /login. */
export default function AdminLogin({ next, notice, google, step }: { next: string; notice: string; google: boolean; step?: "code" | "setup" | undefined }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(Object.hasOwn(notices, notice) ? notices[notice]! : "");
  const [busy, start] = useTransition();

  const run = (signIn: () => Promise<{ error: string }>) => {
    setError("");
    start(async () => {
      try {
        setError((await signIn()).error);
      } catch (e) {
        unstable_rethrow(e); // signed in: the action redirects
        setError("We couldn’t reach Quicklee. Check your connection and try again.");
      }
    });
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-5 flex items-center justify-between gap-3 px-2">
          <Logo />
          <span className="type-footnote capsule flex items-center gap-1.5 rounded-full px-3 py-1 font-medium"><ShieldCheck className="h-3.5 w-3.5" />Admin</span>
        </div>
        <div className="widget rounded-[34px] p-2">
          <div className="widget-inner p-6 sm:p-7">
            {step === "code" ? <>
              <h1 className="type-title-2">Enter your code</h1>
              <p className="type-subhead mt-1 mb-5 text-muted-foreground">The founder console needs the code from your authenticator app.</p>
              <SignInCode area="admin" next={next} />
            </> : step === "setup" ? <>
              <h1 className="type-title-2">Turn on 2FA first</h1>
              <p className="type-subhead mt-1 mb-5 text-muted-foreground">The founder console can see every workspace, so it needs two-step sign-in. It takes a minute, and it covers your workspace sign-in too.</p>
              <TwoFactorSetup area="admin" onDone={() => window.location.reload()} />
            </> : <>
            <h1 className="type-title-2">Admin sign in</h1>
            <p className="type-subhead mt-1 text-muted-foreground">For the Quicklee team only.</p>
            <form onSubmit={(event) => { event.preventDefault(); run(() => signInAdmin(email, password, next)); }} className="mt-5 flex flex-col gap-4">
              <Field label="Email"><Input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
              <Field label="Password"><PasswordInput required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
              {error && <p role="alert" className="type-footnote rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
              <PrimaryButton disabled={busy}>{busy ? "Please wait…" : <>Open admin <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
            </form>
            {google && <><OrLine /><GoogleButton disabled={busy} onClick={() => run(() => signInAdminWithGoogle(next))} /></>}
            </>}
          </div>
        </div>
        <p className="type-subhead mt-5 text-center text-muted-foreground">
          <Link href="/login?reset=1" className="hover:text-foreground">Forgot password?</Link>
          <span aria-hidden className="mx-2">·</span>
          <Link href="/login" className="hover:text-foreground">Workspace sign in</Link>
        </p>
      </div>
    </main>
  );
}
