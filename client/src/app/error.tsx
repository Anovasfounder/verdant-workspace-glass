"use client";

import { unstable_isUnrecognizedActionError as isOldTab } from "next/navigation";
import { useEffect } from "react";
import { StateArt } from "@/components/brand/StateArt";
import { reportCrashAction } from "@/app/actions/report-error";

export default function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  // This tab was opened before the latest deploy: only a full reload helps.
  const old = isOldTab(error);
  // Tell the founders (once per kind of error every 6 hours), unless it's just an old tab.
  useEffect(() => {
    if (old) return;
    const e: { name?: string; message?: string; digest?: string } = error;
    void reportCrashAction({ name: e.name, message: e.message?.slice(0, 300), path: location.pathname, ...(e.digest ? { digest: e.digest } : {}) }).catch(() => {});
  }, [error, old]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <StateArt scene="failure" large />
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {old ? "Quicklee was updated" : "This page didn't load"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {old ? "Reload to carry on with the latest version." : "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (old) window.location.reload();
              else reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {old ? "Reload" : "Try again"}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

