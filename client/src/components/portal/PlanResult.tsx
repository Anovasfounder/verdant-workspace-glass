import { useEffect, useRef } from "react";
import { ArrowRight, RotateCw, X } from "lucide-react";
import { StateArt, type StateScene } from "@/components/brand/StateArt";
import { supportEmail } from "@/data/support";
import type { PurchaseResult } from "@/lib/use-purchase";
import { Layer } from "./Widgets";

const messages: Record<
  PurchaseResult["status"],
  { title: string; scene: StateScene; body: string }
> = {
  active: { title: "Woohoo!", scene: "activated", body: "" },
  failed: {
    title: "Oh no! Payment failed",
    scene: "declined",
    body: "You can try another payment method. If you see a debit, check with support before trying again.",
  },
  closed: {
    title: "Checkout closed",
    scene: "documents",
    body: "You left checkout before we could confirm payment. If you completed it, check your plan before paying again.",
  },
  pending: {
    title: "Checking your payment",
    scene: "meetings",
    body: "We’re waiting for confirmation. This window will update automatically. Please don’t pay again.",
  },
  unavailable: {
    title: "Oh no! Checkout unavailable",
    scene: "failure",
    body: "We couldn’t open the payment window.",
  },
};

export function PlanResult({
  result,
  onClose,
  onRetry,
  successLabel = "Back to billing",
}: {
  result: PurchaseResult;
  onClose: () => void;
  onRetry: () => void;
  successLabel?: string;
}) {
  const { plan, cycle, status, mode, amount, purchase } = result;
  const { title, scene, body } = messages[status];
  const active = status === "active";
  const retry = status === "failed" || status === "unavailable";
  const label = active
    ? successLabel
    : retry
      ? "Review and retry"
      : status === "pending"
        ? "Close"
        : "Back to plans";
  return (
    <Layer onClose={onClose}>
      <ResultDialog onClose={onClose}>
        <div className="mx-auto w-[min(240px,32dvh)] max-w-full [@media(max-height:440px)]:hidden">
          <StateArt scene={scene} large />
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2
            id="plan-result-title"
            className="text-balance text-[28px] [@media(max-height:440px)]:px-9 font-semibold leading-tight tracking-tight"
          >
            {title}
          </h2>
          <p
            id="plan-result-description"
            className="type-subhead mx-auto mt-2 max-w-[38ch] text-balance text-muted-foreground"
          >
            {active
              ? mode === "demo"
                ? `You’re previewing Quicklee ${plan.name}. No payment was made.`
                : `Payment confirmed. Your Quicklee ${plan.name} plan is active.`
              : result.detail || body}
          </p>
        </div>
        <div className="my-5 [@media(max-height:440px)]:my-2 rounded-2xl bg-foreground/[.045] px-4 py-3 text-left">
          <div className="type-callout flex flex-wrap items-center justify-between gap-1 font-semibold">
            <span>
              {plan.name} · {cycle === "monthly" ? "Monthly" : "Yearly"}
            </span>
            <span className="tabular-nums">
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                minimumFractionDigits: 0,
              }).format(amount / 100)}
            </span>
          </div>
          {purchase && (
            <p className="type-footnote mt-1 select-all break-all text-muted-foreground">
              Reference · {purchase}
            </p>
          )}
          {mode === "test" && (
            <p className="type-footnote mt-1 text-muted-foreground">
              Test mode · No real payment
            </p>
          )}
        </div>
        <button
          type="button"
          autoFocus
          onClick={retry ? onRetry : onClose}
          className="type-callout flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-3 py-2 font-semibold text-ink-foreground"
        >
          {label}
          {retry ? (
            <RotateCw className="size-4" />
          ) : (
            <ArrowRight className="size-4" />
          )}
        </button>
        {!active && (
          <a
            href={`mailto:${supportEmail}?subject=${encodeURIComponent("Quicklee plan payment " + (purchase ?? plan.name))}`}
            className="type-subhead mt-4 inline-block text-muted-foreground underline underline-offset-4"
          >
            Email support
          </a>
        )}
      </ResultDialog>
    </Layer>
  );
}

function ResultDialog({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="plan-result-title"
      aria-describedby="plan-result-description"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="modal-card fixed inset-0 m-auto max-h-none w-[calc(100%_-_2rem)] max-w-[430px] overflow-hidden rounded-[32px] border-0 p-0 text-center text-foreground backdrop:bg-black/45 backdrop:backdrop-blur-sm"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-full bg-foreground/5 hover:bg-foreground/10"
      >
        <X className="size-4" />
      </button>
      <div className="max-h-[calc(100dvh_-_2rem)] overflow-x-hidden overflow-y-auto overscroll-contain px-6 pb-6 pt-9 [overflow-wrap:anywhere] sm:px-8 sm:pb-8 [@media(max-height:440px)]:py-4">
        {children}
      </div>
    </dialog>
  );
}
