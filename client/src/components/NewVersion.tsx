"use client";

import { useEffect, useState } from "react";

/**
 * After a deploy, a tab that was already open can call server actions the new version no longer has.
 * Next.js answers those with the header below, and nothing saves until the page is reloaded. Many
 * callers (the background refreshes) ignore a failed call, so this watches the answers themselves
 * and asks for a reload once. It never reloads by itself: someone may be halfway through typing.
 */
const HEADER = "x-nextjs-action-not-found";

export function NewVersion() {
  const [old, setOld] = useState(false);
  useEffect(() => {
    const real = window.fetch;
    const watched: typeof fetch = async (...args) => {
      const res = await real(...args);
      if (res.headers.get(HEADER) === "1") setOld(true);
      return res;
    };
    window.fetch = watched;
    return () => { if (window.fetch === watched) window.fetch = real; };
  }, []);
  if (!old) return null;
  return (
    <div role="alert" className="pop-glass fixed inset-x-4 top-4 z-[9999] mx-auto flex max-w-md items-center gap-3 rounded-[24px] p-4 text-foreground">
      <div className="min-w-0 flex-1">
        <p className="type-callout font-semibold">Quicklee was updated</p>
        <p className="type-footnote mt-0.5 text-muted-foreground">Changes can’t be saved until you reload. Copy anything you’re typing first.</p>
      </div>
      <button type="button" onClick={() => window.location.reload()}
        className="type-callout h-11 shrink-0 rounded-[10px] bg-ink px-5 font-semibold text-ink-foreground">Reload</button>
    </div>
  );
}
