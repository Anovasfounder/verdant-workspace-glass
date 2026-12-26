// What Lee is told about the workspace before he answers (sent with each question to /api/lee).
// Built in the browser from the data the signed-in person can already see on screen, so it never
// reaches past their own view: a client only gets their own portal, never the studio's books.
// Chat message text is left out on purpose (chats are end-to-end encrypted); only counts go in.
import type { AiContext, Audience } from "./assistant";
import { autoLabel, autoSettings, FOLLOW_UPS, kindLabel, leadEmail, modeLabel, type MailKind } from "./lee-autopilot";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const MAX = 16_000;

const section = (title: string, rows: string[], empty: string) =>
  `## ${title}\n${rows.length ? rows.join("\n") : empty}`;
const list = <T>(xs: T[], n: number, f: (x: T) => string) =>
  xs.slice(0, n).map((x) => `- ${f(x)}`);

function freelancer({
  data,
  projects,
  clients = [],
  meetings = [],
  clientDetails = true,
}: AiContext): string[] {
  const { money, home, leads, documents, threads } = data;
  const now = Date.now();
  const upcoming = meetings
    .filter(
      (m) => m.status === "scheduled" && new Date(m.start).getTime() > now,
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  const when = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  const open = money.requests.reduce((s, r) => s + r.amount, 0);
  return [
    section(
      "Clients (use the id in actions; contact details as saved in Quicklee)",
      list(
        clients.filter((c) => c.status !== "past"),
        40,
        (c) =>
          [
            `${c.company || c.name} · contact ${c.name} [id: ${c.id}]`,
            ...(clientDetails
              ? [
                  c.email && `email ${c.email}`,
                  c.phone && `phone ${c.phone}`,
                  c.city && `city ${c.city}`,
                  c.since && `client since ${c.since}`,
                  c.billed ? `billed ${inr(c.billed)}` : "",
                  c.project && `project ${c.project.name} (${c.project.stage}, ${c.project.progress}%, due ${c.project.due})`,
                  c.tags.length ? `tags ${c.tags.join(", ")}` : "",
                  c.notes.trim() && `notes: ${c.notes.trim().replace(/\s+/g, " ").slice(0, 120)}`,
                ]
              : []),
            c.outstanding ? `owes ${inr(c.outstanding)}` : "",
          ].filter(Boolean).join(" · "),
      ),
      "No clients yet",
    ),
    section(
      "Upcoming meetings",
      list(
        upcoming,
        12,
        (m) =>
          `${when(m.start)} · ${m.minutes} min · ${m.title} with ${m.company || m.clientName} [id: ${m.id}]`,
      ),
      "None booked",
    ),
    section(
      "Goal this month",
      home.goal.target
        ? [
            `Collected ${inr(home.goal.collected)} of ${inr(home.goal.target)}; ${inr(home.goal.invoicedUnpaid)} invoiced but unpaid`,
          ]
        : [`Collected ${inr(home.goal.collected)}; no monthly goal set`],
      "",
    ),
    section(
      "Headline numbers",
      list(
        home.stats,
        8,
        (s) =>
          `${s.label}: ${s.prefix ?? ""}${s.value.toLocaleString("en-IN")} (${s.note})`,
      ),
      "None yet",
    ),
    section(
      `Unpaid invoices (${inr(open)} in total)`,
      list(
        money.requests,
        20,
        (r) =>
          `${r.invoice} · ${r.client} · ${inr(r.amount)} · ${r.status} · due ${r.due}`,
      ),
      "Nobody owes money right now",
    ),
    section(
      "Recent payments",
      list(
        money.payments,
        8,
        (p) => `${p.invoice} · ${p.client} · ${inr(p.amount)} · paid ${p.date}`,
      ),
      "None yet",
    ),
    section(
      "Projects",
      list(
        projects,
        20,
        (p) =>
          `${p.name} for ${p.client} · ${p.stage} · ${p.progress}% · due ${p.due} · revisions ${p.revisionsUsed}/${p.revisionsIncluded} [id: ${p.id}]`,
      ),
      "No projects yet",
    ),
    section(
      "Open leads",
      list(
        leads.filter((l) => l.stage !== "won" && l.stage !== "lost"),
        15,
        (l) =>
          `${l.name} (${l.company}) · wants ${l.need.slice(0, 120)} · ${inr(l.value)} · ${l.stage} · ${l.quality} · next: ${l.next}${leadEmail(l) ? " · email on file" : ""} [id: ${l.id}]`,
      ),
      "No open leads",
    ),
    section(
      "Documents",
      list(
        documents,
        20,
        (d) =>
          `${d.name} · ${d.kind} for ${d.client} · ${d.stage}${d.overdue ? " · overdue" : ""}${d.amount ? ` · ${inr(d.amount)}` : ""} · ${d.date}`,
      ),
      "No documents yet",
    ),
    section(
      "To do on home",
      list(home.actions, 8, (a) => `${a.title} (${a.meta})`),
      "Nothing waiting",
    ),
    section(
      "Chats with unread messages",
      list(
        threads.filter((t) => t.unread > 0),
        10,
        (t) => `${t.name} (${t.company}) · ${t.unread} unread`,
      ),
      "No unread chats",
    ),
  ];
}

function client({ data }: AiContext): string[] {
  const { client: c, clientDocs, clientPayments } = data;
  const p = c.project;
  return [
    section(
      "You",
      [
        `${c.user.name} at ${c.user.company}, working with ${c.user.freelancer || "the studio"}`,
      ],
      "",
    ),
    section(
      "Project",
      p
        ? [
            `${p.name} · ${p.progress}% done · started ${p.start} · launch ${p.due} · revisions used ${p.revisionsUsed} of ${p.revisionsIncluded}`,
          ]
        : [],
      "No project shared yet",
    ),
    section(
      "Milestones",
      list(
        c.milestones,
        12,
        (m) =>
          `${m.name}${m.done ? " · done" : m.current ? " · in progress" : ""}`,
      ),
      "None yet",
    ),
    section(
      "Amount due",
      c.amountDue
        ? [
            `${c.amountDue.invoice} · ${inr(c.amountDue.amount)} · due ${c.amountDue.due} · paid so far ${inr(c.amountDue.paid)}`,
          ]
        : [],
      "Nothing due",
    ),
    section(
      "Payment plan",
      list(clientPayments.plan, 10, (i) => JSON.stringify(i)),
      "No plan shared",
    ),
    section(
      "Documents",
      list(
        clientDocs,
        15,
        (d) =>
          `${d.name} · ${d.kind} · ${d.status} · ${d.date}${d.summary ? ` · summary: ${d.summary}` : ""}`,
      ),
      "No documents yet",
    ),
    section(
      "Meetings",
      list(c.meetings, 8, (m) => JSON.stringify(m)),
      "None booked",
    ),
    section(
      "Updates from the studio",
      list(c.updates, 8, (u) => `${u.text} (${u.time})`),
      "None yet",
    ),
  ];
}

/** Plain-text snapshot of what this person can see, capped so a big workspace stays cheap. */
export function leeSnapshot(who: Audience, ctx: AiContext): string {
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const head = `Today is ${today}, ${time} local time. Signed in: ${ctx.name || "unknown"} (${who === "client" ? "a client of the studio" : "the freelancer/studio"}).`;
  const text = [
    head,
    ...(who === "client" ? client(ctx) : freelancer(ctx)),
  ].join("\n\n");
  return text.length > MAX ? `${text.slice(0, MAX)}\n…(cut short)` : text;
}

/**
 * Autopilot as it is now and the emails Lee has waiting, so Lee can change it from chat (the owner and
 * admins; for others it only says who can). Kept short: at most 15 waiting emails, each with its id.
 */
export function autopilotSnapshot(auto: unknown, waiting: { id: string; kind: MailKind; status: string; subject: string; to: string; client: string | null }[], canRun: boolean): string {
  const s = autoSettings(auto);
  const lines = [
    `Lee's Autopilot (Settings → Lee): ${FOLLOW_UPS.map((k) => `${autoLabel[k]}: ${modeLabel[s[k]]}`).join("; ")}; Morning summary: ${s.summary ? "On" : "Off"}; ${s.paused ? "Lee is PAUSED (nothing goes out)" : "Lee is running"}.`,
  ];
  if (!canRun) return [...lines, "Only the owner or an admin can change Autopilot or email clients through Lee."].join("\n");
  const list = waiting.filter((m) => m.status === "held" || m.status === "queued").slice(0, 15);
  lines.push("Lee's waiting emails:", ...(list.length
    ? list.map((m) => `- ${m.subject} · to ${m.client ? `${m.client} (${m.to})` : m.to} · ${kindLabel[m.kind]}, ${m.status === "held" ? "waiting for their Send" : "going out soon"} [id: ${m.id}]`)
    : ["- None"]));
  return lines.join("\n");
}
