import { createMeetingAction } from "@/app/actions/meetings";
import type { Meeting } from "@/data/meetings";

/**
 * Makes a meeting on the connected accounts (Google Calendar/Meet, Zoom) when a real workspace
 * needs that, and returns the meeting with its link and provider ids. No link, no booking: on
 * failure nothing is saved. Used by the Meetings scheduler and by Lee.
 */
export async function makeMeeting(
  m: Meeting,
  client: { email?: string | null | undefined },
  opts: { real: boolean; toCalendar: boolean },
): Promise<{ ok: true; meeting: Meeting } | { ok: false; message: string }> {
  if (!(
    opts.real &&
    (m.mode === "meet" || m.mode === "zoom" || opts.toCalendar)
  ))
    return { ok: true, meeting: m };
  const email =
    client.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(client.email)
      ? client.email
      : null;
  const r = await createMeetingAction({
    mode: m.mode,
    title: m.title,
    start: m.start,
    minutes: m.minutes,
    notes: m.notes,
    client: { name: m.clientName, email },
    calendar: opts.toCalendar,
  }).catch(() => null);
  if (!r)
    return {
      ok: false,
      message: "Lost connection. Check your calendar before trying again.",
    };
  if (!r.ok) return { ok: false, message: r.message };
  return {
    ok: true,
    meeting: {
      ...m,
      ...(r.data.link && { link: r.data.link }),
      ...(r.data.googleEventId && { googleEventId: r.data.googleEventId }),
      ...(r.data.zoomId && { zoomId: r.data.zoomId }),
      ...(r.data.invited && { invited: true }),
    },
  };
}
