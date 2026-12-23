"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { openResetLink } from "@/app/auth/actions";
import { AuthShell, PrimaryButton } from "@/components/auth/Auth";

type Tokens = { access: string; refresh: string };

export default function OpenLink() {
  const [state, setState] = useState<"opening" | "expired" | "busy">("opening");
  const tokens = useRef<Tokens | null>(null);
  const started = useRef(false);

  const open = useCallback(async () => {
    const t = tokens.current;
    if (!t) return setState("expired");
    setState("opening");
    // On success the server moves this tab to the new password screen.
    const result = await openResetLink(t.access, t.refresh).catch(() => ({ error: "busy" }));
    if (result?.error) setState(result.error === "busy" ? "busy" : "expired");
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access = hash.get("access_token"), refresh = hash.get("refresh_token");
    if (access && refresh) tokens.current = { access, refresh };
    // The session doesn't stay in the address bar or the history.
    window.history.replaceState(null, "", window.location.pathname);
    void open();
  }, [open]);

  if (state === "opening") {
    return (
      <AuthShell title="Opening your reset link" sub="Next, you’ll choose a new password.">
        <p role="status" className="type-subhead flex items-center gap-2 text-muted-foreground"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />One moment…</p>
      </AuthShell>
    );
  }
  if (state === "busy") {
    return (
      <AuthShell title="Couldn’t open the link" sub="Check your connection, wait a moment, and try again.">
        <PrimaryButton type="button" onClick={() => void open()}>Try again</PrimaryButton>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="This link no longer works" sub="Reset links work once and expire after a while. Only the link in the latest email works.">
      <PrimaryButton type="button" onClick={() => window.location.assign("/login?reset=1")}>Send a new email</PrimaryButton>
    </AuthShell>
  );
}
