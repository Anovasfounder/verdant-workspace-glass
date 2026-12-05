"use client";

import { useState, useTransition } from "react";
import { updatePassword } from "@/app/auth/actions";
import { AuthShell, Field, PasswordInput, PrimaryButton } from "@/components/auth/Auth";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  return (
    <AuthShell title="Choose a new password" sub="Use at least 8 characters for your Quicklee password.">
      <form className="flex flex-col gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (password !== confirmation) return setError("Your passwords don’t match.");
        setError("");
        start(async () => {
          const result = await updatePassword(password);
          setError(result.error);
        });
      }}>
        <Field label="New password"><PasswordInput required minLength={8} maxLength={256} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        <Field label="Confirm new password"><PasswordInput required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></Field>
        {error && <p role="alert" className="type-subhead text-destructive">{error}</p>}
        <PrimaryButton disabled={busy}>{busy ? "Updating…" : "Update password"}</PrimaryButton>
      </form>
    </AuthShell>
  );
}
