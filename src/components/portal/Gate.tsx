import { useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useSession } from "@/lib/session";
import { useHydrated } from "@/lib/store";

/**
 * Front-end route guard (dummy auth). `workspace` pages need a freelancer or agency session;
 * the client portal accepts a client session, and workspace users may preview it.
 * Renders nothing until the session is read in the browser (the boot loader covers it).
 */
export function Gate({ need, children }: { need: "workspace" | "client"; children: ReactNode }) {
  const s = useSession();
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const ok = !!s && (need === "client" || s.kind !== "client");
  useEffect(() => {
    if (!hydrated || ok) return;
    navigate({ to: s?.kind === "client" ? "/client" : "/login", replace: true });
  }, [hydrated, ok, s, navigate]);
  return hydrated && ok ? <>{children}</> : null;
}
