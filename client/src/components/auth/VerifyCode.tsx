"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from "input-otp";
import { requestPasswordReset, resendSignupCode, verifyResetCode, verifySignupCode } from "@/app/auth/actions";
import { PrimaryButton } from "./Auth";

const RESEND_SECONDS = 60;

/**
 * Six-digit emailed code entry with resend countdown, for confirming a new account or
 * (`recovery`) a password reset. `justSent` starts the countdown, since a code was just emailed.
 */
export function VerifyCode({ email, next = "", justSent = true, recovery = false }: { email: string; next?: string; justSent?: boolean; recovery?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [wait, setWait] = useState(justSent ? RESEND_SECONDS : 0);
  const [busy, start] = useTransition();

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function verify(value = code) {
    if (value.length !== 6 || busy) return;
    setError("");
    setNotice("");
    start(async () => {
      const result = recovery ? await verifyResetCode(email, value) : await verifySignupCode(email, value, next);
      if (result?.error) {
        setError(result.error);
        setCode("");
      }
    });
  }

  function resend() {
    setError("");
    setNotice("");
    start(async () => {
      const result = recovery ? await requestPasswordReset(email) : await resendSignupCode(email);
      if (result.error) setError(result.error);
      else {
        setNotice(recovery ? `We sent ${email} a new email. Only the latest one works.` : "If this account still needs confirming, a new code is on its way.");
        setCode("");
      }
      setWait(RESEND_SECONDS);
    });
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="flex flex-col gap-5">
      <div>
        <span id="verify-code-label" className="type-subhead block font-medium">{recovery ? "Reset code" : "Confirmation code"}</span>
        <OTPInput
          aria-labelledby="verify-code-label"
          maxLength={6}
          pattern={REGEXP_ONLY_DIGITS}
          // Codes copied from the email's tiles arrive as "4 8 2 9 1 3" or one digit per line.
          pasteTransformer={(pasted) => pasted.replace(/\D/g, "").slice(0, 6)}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          disabled={busy}
          value={code}
          onChange={(value) => { setCode(value); setError(""); }}
          onComplete={verify}
          containerClassName="mt-1.5 flex items-center justify-between gap-2 has-[:disabled]:opacity-60"
          render={({ slots }) => <>{slots.map((slot, i) => <Slot key={i} {...slot} />)}</>}
        />
      </div>
      {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
      {notice && <p role="status" className="type-subhead text-muted-foreground">{notice}</p>}
      <PrimaryButton disabled={code.length !== 6 || busy}>{busy ? "Please wait…" : <>Verify and continue <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
      <button type="button" disabled={busy || wait > 0} onClick={resend} className="type-subhead self-center text-muted-foreground hover:text-foreground disabled:opacity-60 disabled:hover:text-muted-foreground">
        {wait > 0 ? `Send a new ${recovery ? "email" : "code"} in ${wait}s` : `Send a new ${recovery ? "email" : "code"}`}
      </button>
    </form>
  );
}

export function Slot({ char, isActive, hasFakeCaret }: SlotProps) {
  return (
    <div className={`input-capsule type-title-3 relative grid h-14 flex-1 place-items-center rounded-[18px] p-0 font-semibold tabular-nums ${isActive ? "shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_25%,transparent)]" : ""}`}>
      {char}
      {hasFakeCaret && <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center"><span className="h-6 w-px animate-caret-blink bg-foreground" /></span>}
    </div>
  );
}
