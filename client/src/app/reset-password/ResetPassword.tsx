"use client";

import { useState, useTransition } from "react";
import { updatePassword } from "@/app/auth/actions";
import { AuthShell, Field, PasswordInput, PrimaryButton } from "@/components/auth/Auth";

export default function ResetPassword({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [next, setNext] = useState("");
  const mismatch = confirmation.length >= password.length && !!confirmation && password !== confirmation;

  if (next) {
    return (
      <AuthShell title="Password updated" sub={<>Your new password for {email} is saved. Use it the next time you sign in.</>}>
        {/* A full page load, so the workspace starts from the fresh session. */}
        <PrimaryButton type="button" onClick={() => window.location.assign(next)}>Continue</PrimaryButton>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" sub={<>For {email}. Use at least 8 characters.</>}>
      <form className="flex flex-col gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (password !== confirmation) return setError("Your passwords don’t match.");
        setError("");
        start(async () => {
          const result = await updatePassword(password);
          if (result.error !== null) setError(result.error);
          else setNext(result.next);
        });
      }}>
        <Field label="New password"><PasswordInput required minLength={8} maxLength={256} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        <Field label="Confirm new password" error={mismatch && "Your passwords don’t match."}><PasswordInput required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>
        {error && <p role="alert" className="type-subhead text-destructive">{error}</p>}
        <PrimaryButton disabled={busy || password.length < 8 || password !== confirmation}>{busy ? "Updating…" : "Update password"}</PrimaryButton>
      </form>
    </AuthShell>
  );
}
