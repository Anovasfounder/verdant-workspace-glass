import { motion } from "framer-motion";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { CountTile, Groove, NestSlot } from "@/components/portal/Widgets";

/**
 * Sign-in / sign-up layout: a calm brand panel on the left (wide screens) that previews the
 * product with real widgets, and the form card on the right.
 */
export function AuthShell({ children, title, sub, footer }: { children: ReactNode; title: string; sub: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel />
      <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-20 sm:px-10">
        <div className="w-full max-w-[440px]">
          <Logo className="mb-8 lg:hidden" />
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="type-title-1">{title}</motion.h1>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 } }} className="type-callout mt-2 text-muted-foreground">{sub}</motion.div>
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1 } }} className="mt-8">{children}</motion.div>
          {footer && <div className="type-subhead mt-8 text-center text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="boot-mark-sm bg-success grid h-10 w-10 place-items-center rounded-[13px] text-primary-foreground shadow-[var(--shadow-success)]">
        <span className="flex items-end gap-[3px]"><i className="block h-2.5 w-1 rounded-full bg-white/90" /><i className="block h-4 w-1 rounded-full bg-white/90" /><i className="block h-3 w-1 rounded-full bg-white/90" /></span>
      </span>
      <span className="type-headline">Verdant</span>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden p-6 lg:block">
      <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[40px] bg-[radial-gradient(120%_90%_at_10%_0%,oklch(0.9_0.08_150/0.9),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.88_0.07_230/0.7),transparent_60%),linear-gradient(160deg,oklch(0.97_0.01_150),oklch(0.93_0.02_200))] p-[clamp(32px,3vw,56px)] shadow-[inset_0_0_0_1px_var(--hairline)] dark:bg-[radial-gradient(120%_90%_at_10%_0%,oklch(0.42_0.1_150/0.7),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.4_0.08_240/0.6),transparent_60%),linear-gradient(160deg,oklch(0.2_0.01_160),oklch(0.16_0.01_240))]">
        <Logo />
        <div className="relative my-10 grid flex-1 place-items-center">
          <motion.div initial={{ opacity: 0, y: 20, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: -4 }} transition={{ delay: 0.15, type: "spring", stiffness: 120, damping: 18 }}
            className="stat-card stat-mint absolute left-[4%] top-[6%] w-[46%] p-5">
            <p className="display-num text-[34px] leading-none">₹1,28,750</p><p className="type-footnote mt-2 font-medium">Collected this month</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28, type: "spring", stiffness: 120, damping: 18 }}
            className="nest-card glass relative z-10 w-[min(420px,80%)] bg-glass-strong">
            <div className="flex items-center gap-4 p-5">
              <CountTile days={8} size={56} />
              <div className="min-w-0"><p className="type-footnote text-muted-foreground">Asha Foods</p><p className="type-headline">Online store</p><p className="type-footnote text-muted-foreground">Backend · 60% done</p></div>
            </div>
            <Groove />
            <NestSlot className="flex items-center justify-between gap-3">
              <p className="type-callout text-sheen font-semibold">Invoice 015 paid</p>
              <span className="bg-success type-footnote rounded-full px-3 py-1 font-semibold text-primary-foreground">+ ₹24,000</span>
            </NestSlot>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20, rotate: 5 }} animate={{ opacity: 1, y: 0, rotate: 5 }} transition={{ delay: 0.4, type: "spring", stiffness: 120, damping: 18 }}
            className="capsule absolute bottom-[8%] right-[4%] flex items-center gap-3 py-2 pl-2 pr-5">
            <span className="ink-ball grid h-9 w-9 place-items-center rounded-full"><Sparkles className="h-4 w-4" /></span>
            <span><span className="type-subhead block font-semibold">Proposal accepted</span><span className="type-footnote block text-muted-foreground">Kunal Fitness · just now</span></span>
          </motion.div>
        </div>
        <div>
          <p className="type-title-2 max-w-[18ch]">Run every client from first hello to final payment.</p>
          <p className="type-callout mt-3 max-w-[44ch] text-foreground/70">For freelancers and agencies: leads, projects, chats, documents and money in one calm workspace, with a portal for your clients.</p>
        </div>
      </div>
    </aside>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | false | undefined; children: ReactNode }) {
  return (
    <label className="block">
      <span className="type-subhead flex items-baseline justify-between gap-3 font-medium"><span>{label}</span>{hint && <span className="type-footnote font-normal text-muted-foreground">{hint}</span>}</span>
      <span className="mt-1.5 block">{children}</span>
      {error && <span className="type-footnote mt-1.5 block text-destructive">{error}</span>}
    </label>
  );
}

export const inputCls = "input-capsule type-callout h-12 px-5";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <Input {...props} type={show ? "text" : "password"} className="pr-14" />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground">
        {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
      </button>
    </span>
  );
}

/** 0–4 strength for the sign-up password meter. */
export function passwordScore(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++;
  return s;
}

export function PrimaryButton({ children, disabled, onClick, type = "submit" }: { children: ReactNode; disabled?: boolean; onClick?: (() => void) | undefined; type?: "submit" | "button" }) {
  return (
    <motion.button type={type} whileTap={{ scale: 0.98 }} disabled={disabled} onClick={onClick}
      className="type-callout flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-ink-foreground transition-opacity disabled:opacity-40">{children}</motion.button>
  );
}

export function OrLine({ text = "or" }: { text?: string }) {
  return <div className="type-footnote my-6 flex items-center gap-3 text-muted-foreground"><span className="h-px flex-1 bg-foreground/10" />{text}<span className="h-px flex-1 bg-foreground/10" /></div>;
}

export function GoogleButton({ onClick, label = "Continue with Google" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="gloss-btn type-callout flex h-12 w-full items-center justify-center gap-3 rounded-full font-medium">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.1a11 11 0 0 0 0 10l3.7-2.8z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" /></svg>
      {label}
    </button>
  );
}
