// Settings → Business: what the studio offers and whether it charges GST. One record per
// workspace; forms, documents and the public page follow it. Pure rules, tested in business.test.ts.
import type { AutoMode } from "./lee-autopilot";
import { projectTypes } from "./projects";

export interface Business {
  /** The studio's own list. Missing until it is first saved here. */
  services?: string[];
  /** Missing = never answered: the money forms ask once. false = GST isn't offered anywhere. */
  gst?: boolean;
  /** Settings → Lee: skills the owner turned off (src/data/lee-skills.ts). Missing = all on. */
  leeOff?: string[];
  /** Settings → Lee → Autopilot (src/data/lee-autopilot.ts). Missing = reminders off, summary on. */
  leeAuto?: { reminders?: AutoMode; enquiries?: AutoMode; papers?: AutoMode; meetings?: AutoMode; reviews?: AutoMode; summary?: boolean; paused?: boolean };
}
export const emptyBusiness: Business = {};

export const GST_RATE = 0.18;
export const MAX_SERVICES = 30;
export const SERVICE_LENGTH = 40;

const clean = (name: string) => name.trim().replace(/\s+/g, " ").slice(0, SERVICE_LENGTH).trim();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Adds a service. The list comes back unchanged when the name is empty, already there, or the list is full. */
export function addService(list: string[], name: string): string[] {
  const s = clean(name);
  return !s || list.length >= MAX_SERVICES || list.some((x) => same(x, s)) ? list : [...list, s];
}

/** Renames a service in place. Unchanged when the new name is empty or belongs to another service. */
export function renameService(list: string[], from: string, to: string): string[] {
  const s = clean(to);
  return !s || s === from || list.some((x) => x !== from && same(x, s)) ? list : list.map((x) => (x === from ? s : x));
}

/** The saved list; before that, the public page's, then what was picked at sign-up. */
export const servicesOf = (b: Business, page: string[], signup: string[]) => b.services ?? (page.length ? page : signup);

/** Project types to pick from: the studio's own services, or the usual ones while it has none. */
export function typeChoices(services: string[], current = ""): string[] {
  const list = services.length ? [...services.filter((s) => !same(s, "Other")), "Other"] : [...projectTypes];
  return current && !list.includes(current) ? [current, ...list] : list;
}
