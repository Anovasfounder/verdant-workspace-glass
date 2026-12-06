import type { User } from "@supabase/supabase-js";

export type AccountKind = "freelancer" | "agency" | "client";

export interface Session {
  accountId: string;
  kind: AccountKind;
  name: string;
  email: string;
  workspace: string;
  userId: string | null;
  actingAs: string | null;
  clientId?: string;
  teamSize?: string;
  services?: string[];
}

const nonEmpty = (value: unknown) => typeof value === "string" ? value.trim() : "";
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function needsGoogleWorkspaceSetup(user: User) {
  const providers: unknown = user.app_metadata["providers"];
  const usesGoogle = user.app_metadata["provider"] === "google" || (Array.isArray(providers) && providers.includes("google"));
  const kind = user.user_metadata["workspace_kind"];
  const hasWorkspace = (kind === "freelancer" || kind === "agency") && !!nonEmpty(user.user_metadata["workspace_name"]);
  return usesGoogle && !nonEmpty(user.app_metadata["quicklee_client_id"]) && !hasWorkspace;
}

export function sessionFromUser(user: User): Session {
  const profile = user.user_metadata;
  const email = user.email ?? "";
  const name = nonEmpty(profile["full_name"]) || nonEmpty(profile["name"]) || email.split("@")[0] || "Quicklee";
  const clientId = nonEmpty(user.app_metadata["quicklee_client_id"]);
  const kind = clientId ? "client" : profile["workspace_kind"] === "agency" ? "agency" : "freelancer";
  const workspace = clientId ? nonEmpty(user.app_metadata["quicklee_company"]) : nonEmpty(profile["workspace_name"]);
  const teamSize = nonEmpty(profile["team_size"]);
  const services: unknown = profile["services"];
  return {
    accountId: user.id,
    kind,
    name,
    email,
    workspace: workspace || (clientId ? "Client portal" : `${firstName(name)} Studio`),
    userId: kind === "agency" ? "owner" : null,
    actingAs: null,
    ...(clientId ? { clientId } : {}),
    ...(kind === "agency" && teamSize ? { teamSize } : {}),
    ...(Array.isArray(services) ? { services: services.filter((value): value is string => typeof value === "string") } : {}),
  };
}

export type PortalSearch = Record<string, string | string[] | undefined>;

/**
 * The founder console (/admin) is for Quicklee's own team. Access comes from server-only
 * app metadata (`quicklee_role: "founder"`, settable with the service key) or from the
 * QUICKLEE_FOUNDER_EMAILS allow-list (comma separated). Client accounts never qualify.
 */
export function isFounder(user: Pick<User, "email" | "app_metadata">, allowList = ""): boolean {
  if (nonEmpty(user.app_metadata["quicklee_client_id"])) return false;
  if (user.app_metadata["quicklee_role"] === "founder") return true;
  const email = (user.email ?? "").trim().toLowerCase();
  return !!email && allowList.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email);
}

export type PortalPath = "/" | "/client" | "/admin";

export function portalDestination(path: PortalPath, search: PortalSearch) {
  const sheet = search["sheet"];
  return typeof sheet === "string" && /^[a-z-]{1,40}$/.test(sheet) ? `${path}?sheet=${sheet}` : path;
}

export function afterLogin(kind: AccountKind, next: string) {
  const home = kind === "client" ? "/client" : "/";
  if (typeof next !== "string") return home;
  const match = /^(\/client|\/admin|\/)(?:\?sheet=([a-z-]{1,40}))?$/.exec(next);
  if (!match || (kind === "client" && match[1] !== "/client")) return home;
  return portalDestination(match[1] as PortalPath, { sheet: match[2] });
}

export function googleWorkspaceSetupPath(next: string) {
  return `/signup/workspace?next=${encodeURIComponent(afterLogin("freelancer", next))}`;
}
