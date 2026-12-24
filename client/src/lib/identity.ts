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
  /** May open the founder console (/admin). */
  founder?: boolean;
}

const nonEmpty = (value: unknown) => typeof value === "string" ? value.trim() : "";
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function needsGoogleWorkspaceSetup(user: User) {
  const providers: unknown = user.app_metadata["providers"];
  const usesGoogle = user.app_metadata["provider"] === "google" || (Array.isArray(providers) && providers.includes("google"));
  const kind = user.user_metadata["workspace_kind"];
  const hasWorkspace = (kind === "freelancer" || kind === "agency") && !!nonEmpty(user.user_metadata["workspace_name"]);
  // Teammates who joined through an invite work in the studio's workspace, not one of their own.
  const joinedTeam = user.user_metadata["joined_team"] === true;
  return usesGoogle && !nonEmpty(user.app_metadata["quicklee_client_id"]) && !hasWorkspace && !joinedTeam;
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

export type PortalPath = "/" | "/client" | "/admin";

export function portalDestination(path: PortalPath, search: PortalSearch) {
  const sheet = search["sheet"];
  return typeof sheet === "string" && /^[a-z-]{1,40}$/.test(sheet) ? `${path}?sheet=${sheet}` : path;
}

/** Where admin sign-in lands: the founder console, on the section that was asked for. Never anywhere else. */
export function adminDestination(next: unknown) {
  const sheet = typeof next === "string" ? /^\/admin\?sheet=([a-z-]{1,40})$/.exec(next)?.[1] : undefined;
  return portalDestination("/admin", { sheet });
}

/** A teammate invite page: /join/<43-character token>. */
const JOIN_RE = /^\/join\/[A-Za-z0-9_-]{43}$/;
export const isJoinPath = (path: string) => typeof path === "string" && JOIN_RE.test(path);
/** A gift link: /gift/<43-character token>. New accounts set up their workspace first, then come back. */
const GIFT_RE = /^\/gift\/[A-Za-z0-9_-]{43}$/;
export const isGiftPath = (path: string) => typeof path === "string" && GIFT_RE.test(path);

export function afterLogin(kind: AccountKind, next: string) {
  const home = kind === "client" ? "/client" : "/";
  if (typeof next !== "string") return home;
  if (isJoinPath(next) || isGiftPath(next)) return kind === "client" ? home : next;
  const match = /^(\/client|\/)(?:\?sheet=([a-z-]{1,40}))?$/.exec(next);
  if (!match || (kind === "client" && match[1] !== "/client")) return home;
  return portalDestination(match[1] as PortalPath, { sheet: match[2] });
}

/**
 * The session as the workspace sees it. A teammate who joined through an invite acts as their
 * own member (role, sections, assigned projects) in the studio that invited them, whatever
 * their Supabase profile says. Owners keep the session their profile gives them.
 */
export function withMembership(s: Session, me: { memberId: string; studio: string; owner: boolean } | null | undefined): Session {
  if (!me || me.owner || s.kind === "client") return s;
  return { ...s, kind: "agency", userId: me.memberId, workspace: me.studio || s.workspace };
}

export function googleWorkspaceSetupPath(next: string) {
  return `/signup/workspace?next=${encodeURIComponent(afterLogin("freelancer", next))}`;
}
