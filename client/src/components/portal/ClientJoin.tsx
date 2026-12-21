"use client";

import { ArrowRight, Check, Clock, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deviceStatusAction, requestAccessAction } from "@/app/actions/device";
import { AuthShell, PrimaryButton } from "@/components/auth/Auth";
import type { DeviceStatus } from "@/server/client-access";
import { LogoMark } from "@/components/brand/LogoMark";

type Stage = { kind: "start" } | { kind: "waiting"; code: string } | { kind: "done"; status: DeviceStatus } | { kind: "error"; message: string };

/**
 * A client opened their portal link. Opening the page does nothing by itself (chat apps open
 * links to build previews); "Continue" asks the studio to let this browser in, then we wait
 * for them to allow it, showing the code they will see too.
 */
export function ClientJoin({ destination, token, company, studio, logo = null, pending }: { destination: string; token: string; company: string; studio: string; logo?: string | null; pending: string | null }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(pending ? { kind: "waiting", code: pending } : { kind: "start" });
  const [busy, start] = useTransition();
  const who = studio || "The studio";

  const ask = () => start(async () => {
    const r = await requestAccessAction(token);
    setStage(r.ok ? { kind: "waiting", code: r.code } : { kind: "error", message: r.message });
  });

  useEffect(() => {
    if (stage.kind !== "waiting") return;
    let stop = false;
    const tick = async () => {
      if (stop || document.hidden) return;
      const s = await deviceStatusAction();
      if (stop) return;
      if (s.status === "approved") router.replace(destination);
      else if (s.status !== "pending") setStage({ kind: "done", status: s.status });
    };
    const timer = setInterval(tick, 3000);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [stage.kind, router, destination]);

  if (stage.kind === "waiting") {
    return (
      <AuthShell title={`Waiting for ${who}`} sub={<>They'll get a request to let this device into <b className="text-foreground">{company}</b>'s portal. This page opens it as soon as they allow it.</>}>
        <div className="rounded-[20px] bg-foreground/[0.04] px-5 py-6 text-center">
          <p className="type-footnote text-muted-foreground">Your code</p>
          <p className="display-num mt-2 text-[44px] leading-none tracking-[0.3em]" aria-label={`Code ${stage.code.split("").join(" ")}`}>{stage.code}</p>
          <p className="type-footnote mt-3 text-muted-foreground">{who} sees the same code. If they ask, read it out to them.</p>
        </div>
        <p className="type-footnote mt-5 flex items-center justify-center gap-2 text-muted-foreground"><Clock className="h-4 w-4 animate-pulse" />The request stays open for 15 minutes.</p>
      </AuthShell>
    );
  }

  if (stage.kind === "done") {
    const text: Record<string, [string, string]> = {
      denied: [`${who} didn't allow this device`, "If that's a mistake, message them and try again."],
      expired: ["The request timed out", `${who} didn't answer within 15 minutes. You can ask again.`],
    };
    const [title, sub] = text[stage.status] ?? ["This link isn't active any more", `Ask ${who} for a new link.`];
    return (
      <AuthShell title={title} sub={sub}>
        <span className="metal mb-6 grid h-14 w-14 place-items-center rounded-[18px]"><X className="h-6 w-6 text-muted-foreground" /></span>
        {stage.status !== "ended" && <PrimaryButton type="button" disabled={busy} onClick={ask}>Ask again<ArrowRight className="h-4 w-4" /></PrimaryButton>}
      </AuthShell>
    );
  }

  return (
    <AuthShell title={`${company}'s project portal`} sub={<>{who} shared this portal with you: progress, files and payments for your project, in one place.</>}>
      <div className="mb-6 flex items-center gap-3">
        <LogoMark logo={logo} name={who} className="h-12 w-12 rounded-[14px] text-[18px]" />
        <span className="type-callout min-w-0 truncate font-semibold">{who}</span>
      </div>
      <ul className="type-subhead mb-8 space-y-3">
        <li className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />No account or password needed.</li>
        <li className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{who} confirms it's you before this device can see anything.</li>
      </ul>
      {stage.kind === "error" && <p role="alert" className="type-footnote mb-4 text-destructive">{stage.message}</p>}
      <PrimaryButton type="button" disabled={busy} onClick={ask}>{busy ? "Sending request…" : "Continue"}<ArrowRight className="h-4 w-4" /></PrimaryButton>
    </AuthShell>
  );
}

/** A plain message screen for the link and portal pages ("this link isn't active"…). */
export function PortalMessage({ title, sub }: { title: string; sub: string }) {
  return <AuthShell title={title} sub={sub}><span className="metal grid h-14 w-14 place-items-center rounded-[18px]"><ShieldCheck className="h-6 w-6 text-muted-foreground" /></span></AuthShell>;
}
