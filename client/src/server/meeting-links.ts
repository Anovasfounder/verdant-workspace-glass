import "server-only";
import { accessToken, OAuthError } from "./oauth";

// Real meetings on the studio's own accounts: a Google Calendar event (with a Meet link and
// an emailed invite for the client) and/or a Zoom meeting. Called from app/actions/meetings.ts.

export interface MeetingInput {
  mode: "meet" | "zoom" | "call" | "office";
  title: string;
  start: string;
  minutes: number;
  notes: string;
  client: { name: string; email: string | null };
  /** Also put it in Google Calendar and invite the client (when Google is connected). */
  calendar: boolean;
  studio: string;
}
export interface MeetingLinks { link?: string; googleEventId?: string; zoomId?: string; invited: boolean; account?: string }

const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const ZOOM = "https://api.zoom.us/v2";

async function api(url: string, token: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, cache: "no-store", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } });
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    console.error("[meetings] provider call failed", new URL(url).host, res.status);
    throw new OAuthError(res.status === 401 ? "expired" : "api_failed");
  }
  return res.status === 204 || res.status === 404 || res.status === 410 ? null : ((await res.json()) as Record<string, unknown>);
}

async function zoomMeeting(userId: string, m: MeetingInput) {
  const { token } = await accessToken(userId, "zoom");
  const body = {
    topic: m.title.slice(0, 200), type: 2,
    start_time: new Date(m.start).toISOString().replace(/\.\d{3}Z$/, "Z"), timezone: "UTC", duration: m.minutes,
    agenda: (m.notes || `${m.title} with ${m.client.name}`).slice(0, 2000),
    settings: { waiting_room: true, join_before_host: false, mute_upon_entry: true },
  };
  const r = await api(`${ZOOM}/users/me/meetings`, token, { method: "POST", body: JSON.stringify(body) });
  const link = r?.["join_url"];
  if (typeof link !== "string" || !link.startsWith("https://")) throw new OAuthError("api_failed");
  return { link, id: String(r?.["id"] ?? "") };
}

async function googleEvent(userId: string, m: MeetingInput, zoomLink: string | undefined) {
  const { token, account } = await accessToken(userId, "google");
  const startMs = new Date(m.start).getTime();
  const where = m.mode === "zoom" ? zoomLink : m.mode === "call" ? "Phone call" : m.mode === "office" ? "In person" : undefined;
  const description = [m.notes, zoomLink && `Join on Zoom: ${zoomLink}`, `Booked with ${m.studio || "your studio"} on Quicklee.`].filter(Boolean).join("\n\n");
  const body: Record<string, unknown> = {
    summary: m.title.slice(0, 300),
    description,
    start: { dateTime: new Date(startMs).toISOString() },
    end: { dateTime: new Date(startMs + m.minutes * 60_000).toISOString() },
    ...(where && { location: where }),
    ...(m.client.email && { attendees: [{ email: m.client.email, displayName: m.client.name }] }),
    reminders: { useDefault: true },
    ...(m.mode === "meet" && { conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } }),
  };
  const q = `conferenceDataVersion=1&sendUpdates=${m.client.email ? "all" : "none"}`;
  let ev = await api(`${CAL}?${q}`, token, { method: "POST", body: JSON.stringify(body) });
  const id = String(ev?.["id"] ?? "");
  if (!id) throw new OAuthError("api_failed");
  if (m.mode !== "meet") return { id, account, link: undefined };
  // Conference creation is asynchronous. Keep checking the same event, never rebook it.
  const eventUrl = `${CAL}/${encodeURIComponent(id)}`;
  try {
    for (const delay of [0, 600, 1200, 2400, 3600]) {
      if (delay) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        ev = await api(eventUrl, token);
      }
      const data = ev?.["conferenceData"] as {
        entryPoints?: { entryPointType: string; uri: string }[];
        createRequest?: { status?: { statusCode?: string } };
      } | undefined;
      const link = ev?.["hangoutLink"] ?? data?.entryPoints?.find((point) => point.entryPointType === "video")?.uri;
      if (typeof link === "string" && link.startsWith("https://meet.google.com/")) return { id, account, link };
      if (data?.createRequest?.status?.statusCode === "failure") break;
    }
    throw new OAuthError("api_failed");
  } catch (error) {
    // Don't leave a linkless invite on the calendar when the user retries.
    await api(`${eventUrl}?sendUpdates=${m.client.email ? "all" : "none"}`, token, { method: "DELETE" })
      .catch(() => console.error("[meetings] incomplete event cleanup failed"));
    throw error;
  }
}

/** Creates the meeting on the connected accounts. Throws OAuthError when an account is missing or fails. */
export async function createMeetingLinks(userId: string, m: MeetingInput): Promise<MeetingLinks> {
  const out: MeetingLinks = { invited: false };
  if (m.mode === "zoom") {
    const z = await zoomMeeting(userId, m);
    out.link = z.link; out.zoomId = z.id;
  }
  if (m.mode === "meet" || m.calendar) {
    try {
      const g = await googleEvent(userId, m, out.link);
      out.googleEventId = g.id; out.account = g.account;
      out.invited = !!m.client.email;
      if (m.mode === "meet") {
        if (!g.link) throw new OAuthError("api_failed");
        out.link = g.link;
      }
    } catch (e) {
      // A Meet meeting can't exist without Google; for the others the calendar copy is a bonus.
      if (m.mode === "meet") throw e;
      if (!(e instanceof OAuthError && e.kind === "not_connected")) console.error("[meetings] calendar copy skipped", (e as Error)?.message);
    }
  }
  return out;
}

/** Cancels on the providers: the calendar event (the client gets a cancellation email) and the Zoom room. */
export async function cancelMeetingLinks(userId: string, ids: { googleEventId?: string | undefined; zoomId?: string | undefined }) {
  const failed: string[] = [];
  if (ids.googleEventId) {
    try {
      const { token } = await accessToken(userId, "google");
      await api(`${CAL}/${encodeURIComponent(ids.googleEventId)}?sendUpdates=all`, token, { method: "DELETE" });
    } catch { failed.push("Google Calendar"); }
  }
  if (ids.zoomId) {
    try {
      const { token } = await accessToken(userId, "zoom");
      await api(`${ZOOM}/meetings/${encodeURIComponent(ids.zoomId)}`, token, { method: "DELETE" });
    } catch { failed.push("Zoom"); }
  }
  return failed;
}
