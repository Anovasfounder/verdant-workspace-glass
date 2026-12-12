"use client";

import { useState, type FormEvent } from "react";
import { Check, Star } from "lucide-react";
import { submitReviewAction } from "@/app/actions/marketing";
import { LogoMark } from "@/components/brand/LogoMark";
import { Lockup } from "@/components/brand/Brand";
import { Label, areaCls } from "@/components/portal/Forms";
import { PrimaryButton } from "@/components/auth/Auth";
import type { ReviewAskInfo } from "@/server/marketing";

const words = ["", "Not great", "Okay", "Good", "Very good", "Excellent"];

/** A client rates the studio and writes a few lines. Writing again replaces their earlier review. */
export function ReviewForm({ token, info }: { token: string; info: ReviewAskInfo }) {
  const [rating, setRating] = useState(info.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [quote, setQuote] = useState(info.quote ?? "");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const first = info.name.split(" ")[0] || info.name;
  const ok = rating >= 1 && quote.trim().length >= 5;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || state === "sending") return;
    setState("sending"); setError(null);
    const r = await submitReviewAction({ token, rating, quote });
    if (r.ok) setState("sent");
    else { setState("idle"); setError(r.message); }
  };
  const shown = hover || rating;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-5 py-16">
      <LogoMark logo={info.logo} name={info.studio} className="h-14 w-14 rounded-[18px] text-[22px]" />
      {state === "sent" ? (
        <div className="mt-6">
          <span className="bg-success grid h-10 w-10 place-items-center rounded-full text-primary-foreground"><Check className="h-5 w-5" strokeWidth={3} /></span>
          <h1 className="type-title-1 mt-4">Thank you, {first}</h1>
          <p className="type-callout mt-2 text-muted-foreground">Your review is with {info.studio}. You can open this link again to change it.</p>
        </div>
      ) : (
        <>
          <h1 className="type-title-1 mt-6">How was working with {info.studio}?</h1>
          <p className="type-callout mt-2 text-muted-foreground">{info.quote ? "You can change your review below." : `Hi ${first}, a few lines help others decide. It takes a minute.`}</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <Label group label="Your rating" hint={words[shown]}>
              <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n} star${n === 1 ? "" : "s"}`} aria-pressed={rating === n} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-muted">
                    <Star className={`h-7 w-7 ${n <= shown ? "fill-[oklch(0.8_0.15_80)] text-[oklch(0.8_0.15_80)]" : "text-muted-foreground/40"}`} />
                  </button>
                ))}
              </div>
            </Label>
            <Label label="Your review" hint={`${quote.trim().length}/600`}>
              <textarea rows={5} value={quote} maxLength={600} onChange={(e) => setQuote(e.target.value)} placeholder="What did they do for you, and how was it?" className={areaCls} />
            </Label>
            <p className="type-footnote text-muted-foreground">{info.studio} may show your review, with your name ({info.name}) and company ({info.company}), on their public page.</p>
            {error && <p className="type-footnote text-destructive">{error}</p>}
            <PrimaryButton disabled={!ok || state === "sending"}>{state === "sending" ? "Sending…" : info.quote ? "Update review" : "Send review"}</PrimaryButton>
          </form>
        </>
      )}
      <footer className="mt-12 flex items-center gap-2 text-[12px] text-muted-foreground">Made with <Lockup height={18} /></footer>
    </main>
  );
}
