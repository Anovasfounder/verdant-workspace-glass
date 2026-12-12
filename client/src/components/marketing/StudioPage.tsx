"use client";

import { useState, type FormEvent } from "react";
import { Check, MapPin, Star } from "lucide-react";
import { sendEnquiryAction } from "@/app/actions/marketing";
import { LogoMark } from "@/components/brand/LogoMark";
import { Lockup } from "@/components/brand/Brand";
import { Label, areaCls, fieldCls } from "@/components/portal/Forms";
import { PrimaryButton } from "@/components/auth/Auth";
import { inr } from "@/components/portal/useCountUp";
import type { PublicPageView } from "@/server/marketing";

const budgets = [0, 25_000, 50_000, 100_000, 250_000];

/** The studio's public page: who they are, what they do, what clients say, and a way to ask about work. */
export function StudioPage({ slug, page, referred }: { slug: string; page: PublicPageView; referred: boolean }) {
  const avg = page.reviews.length ? page.reviews.reduce((a, r) => a + r.rating, 0) / page.reviews.length : 0;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[720px] px-5 pb-16 pt-[clamp(32px,6vw,72px)]">
      <header className="flex items-start gap-4">
        <LogoMark logo={page.logo} name={page.studio} className="h-16 w-16 rounded-[22px] text-[26px]" />
        <div className="min-w-0 flex-1">
          <h1 className="type-title-1 break-words">{page.studio}</h1>
          {page.tagline && <p className="type-callout mt-1 text-muted-foreground">{page.tagline}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold ${page.available ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${page.available ? "bg-primary" : "bg-muted-foreground"}`} />{page.available ? "Taking new projects" : "Fully booked right now"}
            </span>
            {page.reviews.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[12px] font-semibold"><Star className="h-3 w-3 fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" />{avg.toFixed(1)} · {page.reviews.length} review{page.reviews.length === 1 ? "" : "s"}</span>}
            {page.city && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[12px] font-semibold"><MapPin className="h-3 w-3" />{page.city}</span>}
          </div>
        </div>
      </header>

      {page.services.length > 0 && (
        <section className="mt-8">
          <h2 className="type-headline">What we do</h2>
          <div className="mt-3 flex flex-wrap gap-2">{page.services.map((s) => <span key={s} className="rounded-full px-3.5 py-1.5 text-[13px] shadow-[inset_0_0_0_1px_var(--hairline)]">{s}</span>)}</div>
        </section>
      )}

      {page.reviews.length > 0 && (
        <section className="mt-8">
          <h2 className="type-headline">What clients say</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {page.reviews.map((r, i) => (
              <figure key={i} className="rounded-[22px] bg-muted/50 p-4">
                <div className="flex gap-0.5" aria-label={`${r.rating} out of 5`}>{Array.from({ length: 5 }).map((_, j) => <Star key={j} className={`h-3.5 w-3.5 ${j < r.rating ? "fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" : "text-muted-foreground/40"}`} />)}</div>
                <blockquote className="mt-2 text-[14px] leading-snug">“{r.quote}”</blockquote>
                <figcaption className="mt-2 text-[12px] text-muted-foreground">{r.name}{r.company && r.company !== r.name ? ` · ${r.company}` : ""}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="widget mt-10 p-1.5"><div className="widget-inner rounded-[22px] p-5 sm:p-6">
        <h2 className="type-title-2">{page.available ? "Tell us about your project" : "Get in touch"}</h2>
        <p className="type-callout mt-1 text-muted-foreground">{page.available ? `${page.studio} will get back to you soon.` : "We're fully booked, but leave a note and we'll reply when a spot opens up."}</p>
        {referred && page.referral ? <p className="mt-3 rounded-[16px] bg-[oklch(0.62_0.13_150/0.1)] px-4 py-3 text-[13px]">A past client sent you here: you get ₹{inr(page.referral)} off your first project.</p> : null}
        <Enquiry slug={slug} referred={referred} />
      </div></section>

      <footer className="mt-10 flex items-center justify-center gap-2 text-[12px] text-muted-foreground">Made with <Lockup height={18} /></footer>
    </main>
  );
}

function Enquiry({ slug, referred }: { slug: string; referred: boolean }) {
  const [f, setF] = useState({ name: "", company: "", contact: "", need: "", budget: 0, referredBy: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const ok = f.name.trim().length >= 2 && f.contact.trim().length >= 5;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || state === "sending") return;
    setState("sending"); setError(null);
    const r = await sendEnquiryAction({ slug, ...f, referredBy: referred ? f.referredBy : null });
    if (r.ok) setState("sent");
    else { setState("idle"); setError(r.message); }
  };
  if (state === "sent") return (
    <div className="mt-6 flex items-center gap-3 rounded-[18px] bg-accent px-4 py-4 text-accent-foreground">
      <span className="bg-success grid h-9 w-9 shrink-0 place-items-center rounded-full text-primary-foreground"><Check className="h-4 w-4" strokeWidth={3} /></span>
      <p className="text-[14px] font-medium">Thanks, {f.name.trim().split(" ")[0]}. Your message is in. Expect a reply on {f.contact.includes("@") ? "email" : "your phone"}.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Label label="Your name"><input required value={f.name} maxLength={120} onChange={set("name")} autoComplete="name" className={fieldCls} /></Label>
        <Label label="Company" hint="Optional"><input value={f.company} maxLength={120} onChange={set("company")} autoComplete="organization" className={fieldCls} /></Label>
      </div>
      <Label label="Email or phone"><input required value={f.contact} maxLength={200} onChange={set("contact")} autoComplete="email" placeholder="you@company.com or +91 98…" className={fieldCls} /></Label>
      <Label label="What do you need?"><textarea rows={4} value={f.need} maxLength={1000} onChange={set("need")} placeholder="A few lines about the project and when you'd like it done" className={areaCls} /></Label>
      <Label group label="Budget">
        <div className="flex flex-wrap gap-2">
          {budgets.map((b) => (
            <button key={b} type="button" onClick={() => setF((x) => ({ ...x, budget: b }))} aria-pressed={f.budget === b}
              className={`h-9 rounded-full px-3.5 text-[13px] font-medium ${f.budget === b ? "bg-ink text-ink-foreground" : "bg-muted/70"}`}>{b ? `₹${inr(b)}+` : "Not sure"}</button>
          ))}
        </div>
      </Label>
      {referred && <Label label="Who sent you?" hint="Optional"><input value={f.referredBy} maxLength={120} onChange={set("referredBy")} className={fieldCls} /></Label>}
      {/* Honeypot: hidden from people, filled by bots. */}
      <input tabIndex={-1} autoComplete="off" aria-hidden value={f.website} onChange={set("website")} name="website" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p className="type-footnote text-destructive">{error}</p>}
      <PrimaryButton disabled={!ok || state === "sending"}>{state === "sending" ? "Sending…" : "Send enquiry"}</PrimaryButton>
    </form>
  );
}
