"use client";

import { ArrowRight, Check, Clock, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { partnerAskAction, partnerStatusAction } from "@/app/actions/partner";
import { AuthShell, PrimaryButton } from "@/components/auth/Auth";
import type { PartnerStatus } from "@/server/affiliates";

type Stage = { kind: "start" } | { kind: "waiting"; code: string } | { kind: "done"; status: PartnerStatus } | { kind: "error"; message: string };

/**
 * An affiliate opened their sign-in link (/a/<token>). Opening it does nothing by itself (chat
 * apps open links to build previews); "Continue" asks Quicklee to let this browser in, then we
 * wait for a founder to allow it in Admin → Affiliates, showing the code they see too.
 */
export function PartnerJoin({ token, name, pending }: { token: string; name: string; pending: string | null }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(pending ? { kind: "waiting", code: pending } : { kind: "start" });
  const [busy, start] = useTransition();

  const ask = () => start(async () => {
    const r = await partnerAskAction(token);
    setStage(r.ok ? { kind: "waiting", code: r.code } : { kind: "error", message: r.message });
  });

  useEffect(() => {
    if (stage.kind !== "waiting") return;
    let stop = false;
    const tick = async () => {
      if (stop || document.hidden) return;
      const s = await partnerStatusAction();
      if (stop) return;
      if (s.status === "approved") router.replace("/partner");
      else if (s.status !== "pending") setStage({ kind: "done", status: s.status });
    };
    const timer = setInterval(tick, 3000);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [stage.kind, router]);

  if (stage.kind === "waiting") {
    return (
      <AuthShell title="Waiting for Quicklee" sub="The Quicklee team gets a request to let this browser into your partner page. This page opens it as soon as they allow it.">
        <div className="rounded-[20px] bg-foreground/[0.04] px-5 py-6 text-center">
          <p className="type-footnote text-muted-foreground">Your code</p>
          <p className="display-num mt-2 text-[44px] leading-none tracking-[0.3em]" aria-label={`Code ${stage.code.split("").join(" ")}`}>{stage.code}</p>
          <p className="type-footnote mt-3 text-muted-foreground">They see the same code. If they ask, read it out to them.</p>
        </div>
        <p className="type-footnote mt-5 flex items-center justify-center gap-2 text-muted-foreground"><Clock className="h-4 w-4 animate-pulse" />The request stays open for 15 minutes.</p>
      </AuthShell>
    );
  }

  if (stage.kind === "done") {
    const text: Record<string, [string, string]> = {
      denied: ["This browser wasn't allowed", "If that's a mistake, message the Quicklee team and try again."],
      expired: ["The request timed out", "Nobody answered within 15 minutes. You can ask again."],
    };
    const [title, sub] = text[stage.status] ?? ["This link isn't active any more", "Ask the Quicklee team for a new one."];
    return (
      <AuthShell title={title} sub={sub}>
        <span className="metal mb-6 grid h-14 w-14 place-items-center rounded-[18px]"><X className="h-6 w-6 text-muted-foreground" /></span>
        {(stage.status === "denied" || stage.status === "expired") && <PrimaryButton type="button" disabled={busy} onClick={ask}>Ask again<ArrowRight className="h-4 w-4" /></PrimaryButton>}
      </AuthShell>
    );
  }

  return (
    <AuthShell title={`Welcome, ${name}`} sub="This is your Quicklee partner page: your referral link, what you've earned, and payouts, in one place.">
      <ul className="type-subhead mb-8 space-y-3">
        <li className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />No account or password needed.</li>
        <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />The Quicklee team confirms it's you before this browser can see anything.</li>
      </ul>
      {stage.kind === "error" && <p role="alert" className="type-footnote mb-4 text-destructive">{stage.message}</p>}
      <PrimaryButton type="button" disabled={busy} onClick={ask}>{busy ? "Sending request…" : "Continue"}<ArrowRight className="h-4 w-4" /></PrimaryButton>
    </AuthShell>
  );
}
