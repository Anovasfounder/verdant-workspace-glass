"use client";

import { ArrowRight, Copy, Check } from "lucide-react";
import { useState, useTransition } from "react";
import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import { cancelSignInCode, confirmTwoFactor, startTwoFactor, verifySignInCode } from "@/app/auth/two-factor";
import { groupedSecret } from "@/lib/two-factor";
import { AuthShell, PrimaryButton } from "./Auth";
import { Slot } from "./VerifyCode";

type Area = "workspace" | "admin";

/** Six boxes for an authenticator code. Submits by itself on the sixth digit. */
export function CodeBoxes({ id, value, onChange, onComplete, disabled }: { id: string; value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled?: boolean }) {
  return (
    <OTPInput
      aria-labelledby={id}
      maxLength={6}
      pattern={REGEXP_ONLY_DIGITS}
      pasteTransformer={(pasted) => pasted.replace(/\D/g, "").slice(0, 6)}
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      disabled={disabled}
      value={value}
      onChange={onChange}
      onComplete={onComplete}
      containerClassName="mt-1.5 flex items-center justify-between gap-2 has-[:disabled]:opacity-60"
      render={({ slots }) => <>{slots.map((slot, i) => <Slot key={i} {...slot} />)}</>}
    />
  );
}

/**
 * Sign-in, second step: the 6-digit code from the authenticator app. `stay` reloads this page
 * instead of going on (a password reset carries on where it was).
 */
export function SignInCode({ area, next = "", stay = false }: { area: Area; next?: string; stay?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  function verify(value = code) {
    if (value.length !== 6 || busy) return;
    setError("");
    start(async () => {
      const r = await verifySignInCode(area, value, next, stay);
      if (r?.error) { setError(r.error); setCode(""); }
      else if (stay) window.location.reload();
    });
  }

  function leave() {
    start(async () => {
      await cancelSignInCode(area);
      window.location.href = area === "admin" ? "/admin" : "/login";
    });
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="flex flex-col gap-5">
      <div>
        <span id="signin-code-label" className="type-subhead block font-medium">Code from your authenticator app</span>
        <CodeBoxes id="signin-code-label" value={code} onChange={(v) => { setCode(v); setError(""); }} onComplete={verify} disabled={busy} />
        <p className="type-footnote mt-2 text-muted-foreground">Open Google Authenticator, Authy, 1Password or the app you used, and type the code shown for Quicklee.</p>
      </div>
      {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
      <PrimaryButton disabled={code.length !== 6 || busy}>{busy ? "Please wait…" : <>Verify and continue <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
      <p className="type-footnote text-center text-muted-foreground">Lost your phone? Email <a className="underline" href="mailto:support@quicklee.pro">support@quicklee.pro</a> from your account’s email address and we’ll help you back in.</p>
      <button type="button" disabled={busy} onClick={leave} className="type-subhead self-center text-muted-foreground hover:text-foreground disabled:opacity-60">Sign in with another account</button>
    </form>
  );
}

/**
 * Adding an authenticator app: scan the QR code (or type the key), then its first code.
 * Used in Settings → Security and, for founders, before the console opens.
 */
export function TwoFactorSetup({ area, onDone, onCancel }: { area: Area; onDone: () => void; onCancel?: () => void }) {
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();

  function begin() {
    setError("");
    start(async () => {
      const r = await startTwoFactor(area);
      if (r.error !== null) setError(r.error);
      else setSetup({ factorId: r.factorId, qr: r.qr, secret: r.secret });
    });
  }

  function confirm(value = code) {
    if (!setup || value.length !== 6 || busy) return;
    setError("");
    start(async () => {
      const r = await confirmTwoFactor(area, setup.factorId, value);
      if (r.error !== null) { setError(r.error); setCode(""); }
      else onDone();
    });
  }

  if (!setup) {
    return (
      <div className="flex flex-col gap-4">
        <ol className="type-subhead list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator, Authy or 1Password all work.</li>
          <li>Scan the QR code we show you with that app.</li>
          <li>Type the 6-digit code the app shows. From then on, signing in asks for a fresh code.</li>
        </ol>
        {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
        <PrimaryButton type="button" disabled={busy} onClick={begin}>{busy ? "Please wait…" : <>Show the QR code <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
        {onCancel && <button type="button" onClick={onCancel} className="type-subhead self-center text-muted-foreground hover:text-foreground">Not now</button>}
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); confirm(); }} className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        {/* Supabase draws the QR code as an SVG data URL; it holds the secret, so it's never saved. */}
        <img src={setup.qr} alt="QR code to scan with your authenticator app" width={184} height={184} className="rounded-[18px] bg-white p-3" />
        <div className="w-full rounded-[16px] bg-pane px-4 py-3">
          <p className="type-footnote text-muted-foreground">Can’t scan? Type this key into the app instead:</p>
          <div className="mt-1 flex items-center gap-2">
            <code className="type-callout min-w-0 flex-1 break-all font-mono tracking-wide">{groupedSecret(setup.secret)}</code>
            <button type="button" aria-label="Copy the key" onClick={() => { void navigator.clipboard?.writeText(setup.secret); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-foreground/5">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button>
          </div>
        </div>
      </div>
      <div>
        <span id="setup-code-label" className="type-subhead block font-medium">Code the app shows</span>
        <CodeBoxes id="setup-code-label" value={code} onChange={(v) => { setCode(v); setError(""); }} onComplete={confirm} disabled={busy} />
      </div>
      {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
      <PrimaryButton disabled={code.length !== 6 || busy}>{busy ? "Please wait…" : <>Turn on 2FA <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
      <p className="type-footnote text-center text-muted-foreground">Turning it on signs you out on your other devices.</p>
      {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="type-subhead self-center text-muted-foreground hover:text-foreground">Cancel</button>}
    </form>
  );
}

/** The code step as a whole page, for server pages (a password reset with 2FA on). */
export function SignInCodePage({ title, sub, area = "workspace", next = "", stay = false }: { title: string; sub: string; area?: Area; next?: string; stay?: boolean }) {
  return <AuthShell title={title} sub={sub}><SignInCode area={area} next={next} stay={stay} /></AuthShell>;
}
