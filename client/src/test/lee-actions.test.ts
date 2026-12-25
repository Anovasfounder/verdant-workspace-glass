import { describe, expect, test } from "bun:test";
import type { ClientProfile } from "@/data/clients";
import type { Member } from "@/data/team";
import type { Lead } from "@/data/leads";
import { prepareAction, type RawAction } from "@/lib/lee-actions";

// Lee only proposes; prepareAction decides whether a proposal may even be shown as a card.

const client = (id: string, status: ClientProfile["status"] = "active") =>
  ({ id, name: "Rahul Mehta", company: "Acme Foods", status }) as ClientProfile;
const clients = [client("c1"), client("old", "past")];
const solo = { clients, actor: null };
const viewer = (sections: Member["sections"]) => ({
  clients,
  actor: { role: "member", sections, projects: [] } as Pick<
    Member,
    "role" | "sections" | "projects"
  >,
});

const msg = (over: Partial<RawAction> = {}): RawAction => ({
  type: "message",
  summary: "Send a reminder",
  clientId: "c1",
  text: "Hi Rahul",
  ...over,
});

describe("prepareAction", () => {
  test("a message to a known client becomes a card", () => {
    expect(prepareAction(msg(), solo)).toMatchObject({
      type: "message",
      clientId: "c1",
      client: "Acme Foods",
      contact: "Rahul Mehta",
      text: "Hi Rahul",
    });
  });

  test("an unknown, made-up or past client is refused", () => {
    expect(prepareAction(msg({ clientId: "nope" }), solo)).toBeNull();
    expect(prepareAction(msg({ clientId: undefined }), solo)).toBeNull();
    expect(prepareAction(msg({ clientId: "old" }), solo)).toBeNull();
  });

  test("an empty message is refused and a long one is cut to the chat limit", () => {
    expect(prepareAction(msg({ text: "   " }), solo)).toBeNull();
    const long = prepareAction(msg({ text: "x".repeat(9000) }), solo);
    expect(long && long.type === "message" && long.text.length).toBe(4000);
  });

  test("a teammate needs the section the action touches", () => {
    expect(prepareAction(msg(), viewer(["home", "projects"]))).toBeNull();
    expect(prepareAction(msg(), viewer(["home", "chats"]))).not.toBeNull();
    const doc: RawAction = {
      type: "document",
      summary: "Invoice",
      clientId: "c1",
      docKind: "invoice",
      lines: [{ label: "Design", amount: 50000 }],
    };
    expect(prepareAction(doc, viewer(["chats"]))).toBeNull();
    expect(prepareAction(doc, viewer(["documents"]))).toMatchObject({
      type: "document",
      lines: [{ label: "Design", amount: 50000 }],
    });
  });

  test("document lines drop blanks and negative amounts", () => {
    const a = prepareAction(
      {
        type: "document",
        summary: "x",
        clientId: "c1",
        docKind: "proposal",
        lines: [
          { label: "", amount: 5 },
          { label: "Refund", amount: -10 },
          { label: "Build", amount: 1234.6 },
        ],
      },
      solo,
    );
    expect(a && a.type === "document" && a.lines).toEqual([
      { label: "Build", amount: 1235 },
    ]);
  });

  test("meetings fill sensible defaults for a bad date, time or length", () => {
    const a = prepareAction(
      {
        type: "meeting",
        summary: "Call",
        clientId: "c1",
        date: "next tuesday",
        time: "4pm",
        minutes: 17,
      },
      solo,
    );
    expect(a).toMatchObject({
      type: "meeting",
      time: "11:00",
      minutes: 30,
      title: "Catch-up",
    });
    expect(
      a && a.type === "meeting" && /^\d{4}-\d{2}-\d{2}$/.test(a.date),
    ).toBe(true);
  });

  test("to-dos and leads need their main text", () => {
    expect(
      prepareAction({ type: "todo", summary: "x", text: "renew domain" }, solo),
    ).toMatchObject({ type: "todo", text: "renew domain" });
    expect(prepareAction({ type: "todo", summary: "x" }, solo)).toBeNull();
    expect(
      prepareAction({ type: "lead", summary: "x", company: "Nova" }, solo),
    ).toBeNull();
    expect(
      prepareAction(
        { type: "lead", summary: "x", name: "Kabir", value: -5 },
        solo,
      ),
    ).toMatchObject({ name: "Kabir", value: 0, source: "Referral" });
  });

  test("nothing proposed, nothing shown", () => {
    expect(prepareAction(undefined, solo)).toBeNull();
  });
});

// Step 1 of "Lee manages the app": changes to clients, projects, leads and meetings.
describe("prepareAction: changes", () => {
  const full = { ...client("c1"), email: "old@acme.in", phone: "98", city: "Pune", notes: "VIP" } as ClientProfile;
  const project = { id: "p1", name: "Site", status: "active", progress: 40, priority: "medium", dueDate: "2027-01-10", lead: "m9", archived: false } as never;
  const lead = { id: "l1", name: "Riya", company: "Bloom", stage: "new", quality: "warm", next: "First reply", note: "" } as never;
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
  const meeting = { id: "m1", clientId: "c1", clientName: "Rahul", company: "Acme Foods", title: "Kick-off", start: soon, minutes: 30, status: "scheduled" } as never;
  const env = { clients: [full], actor: null, projects: [project], leads: [lead], meetings: [meeting] };

  test("a client edit lists only what changes and adds notes under the old ones", () => {
    const a = prepareAction({ type: "client_update", summary: "Update Acme", clientId: "c1", email: "new@acme.in", city: "Pune", note: "Prefers calls" }, env);
    expect(a).toMatchObject({ type: "edit", target: "client", id: "c1", patch: { email: "new@acme.in", notes: "VIP\nPrefers calls" } });
    expect(a && a.type === "edit" && a.changes.map((c) => c.label)).toEqual(["Email", "Notes"]);
  });

  test("a bad email or no real change gives no card", () => {
    expect(prepareAction({ type: "client_update", summary: "x", clientId: "c1", email: "not-an-email" }, env)).toBeNull();
    expect(prepareAction({ type: "client_update", summary: "x", clientId: "c1", city: "Pune" }, env)).toBeNull();
  });

  test("a project moves status and progress, and can only be archived, not deleted", () => {
    const a = prepareAction({ type: "project_update", summary: "Move Site to review", projectId: "p1", status: "review", progress: 140, archive: true }, env);
    expect(a).toMatchObject({ type: "edit", target: "project", patch: { status: "review", progress: 100, archived: true } });
  });

  test("a project the person can't see, or can't edit, gives no card", () => {
    expect(prepareAction({ type: "project_update", summary: "x", projectId: "nope", status: "review" }, env)).toBeNull();
    const member = { ...env, actor: { id: "m2", role: "member", sections: ["projects"], projects: ["p1"] } as never };
    expect(prepareAction({ type: "project_update", summary: "x", projectId: "p1", status: "review" }, member)).toBeNull();
    const projectLead = { ...env, actor: { id: "m9", role: "member", sections: ["projects"], projects: ["p1"] } as never };
    expect(prepareAction({ type: "project_update", summary: "x", projectId: "p1", status: "review" }, projectLead)).not.toBeNull();
  });

  test("a lead moves stage; a made-up stage is ignored", () => {
    expect(prepareAction({ type: "lead_update", summary: "x", leadId: "l1", stage: "contacted", next: "Send proposal" }, env)).toMatchObject({ patch: { stage: "contacted", next: "Send proposal" } });
    expect(prepareAction({ type: "lead_update", summary: "x", leadId: "l1", stage: "maybe" as never }, env)).toBeNull();
  });

  test("a booked future meeting can be moved or cancelled; a made-up one can't", () => {
    expect(prepareAction({ type: "reschedule", summary: "x", meetingId: "m1", date: "2027-02-01", time: "15:00" }, env)).toMatchObject({ type: "reschedule", date: "2027-02-01", time: "15:00", minutes: 30 });
    expect(prepareAction({ type: "reschedule", summary: "x", meetingId: "m1", date: "soon" }, env)).toBeNull();
    expect(prepareAction({ type: "cancel_meeting", summary: "x", meetingId: "m1" }, env)).toMatchObject({ type: "cancel_meeting", client: "Acme Foods" });
    expect(prepareAction({ type: "cancel_meeting", summary: "x", meetingId: "zzz" }, env)).toBeNull();
  });

  test("a teammate without the section gets no card", () => {
    const noLeads = { ...env, actor: { role: "member", sections: ["projects"], projects: [] } as never };
    expect(prepareAction({ type: "lead_update", summary: "x", leadId: "l1", stage: "won" }, noLeads)).toBeNull();
    expect(prepareAction({ type: "cancel_meeting", summary: "x", meetingId: "m1" }, noLeads)).toBeNull();
  });
});

describe("Autopilot from chat", () => {
  const withMail = [{ ...client("c1"), email: "rahul@acme.in" } as ClientProfile, client("c2")];
  const owner = { clients: withMail, actor: null };
  const member = { clients: withMail, actor: { role: "member", sections: ["clients", "chats"], projects: [] } as Pick<Member, "role" | "sections" | "projects"> };
  const mail = (over: Partial<RawAction> = {}): RawAction => ({ type: "email", summary: "Email Rahul", clientId: "c1", subject: "Tuesday", text: "Hi Rahul", ...over });

  test("an email goes only to a client with an email saved, from the owner or an admin", () => {
    expect(prepareAction(mail({ now: true }), owner)).toMatchObject({ type: "email", to: "rahul@acme.in", client: "Acme Foods", subject: "Tuesday", now: true });
    expect(prepareAction(mail(), owner)).toMatchObject({ now: false });
    expect(prepareAction(mail({ clientId: "c2" }), owner)).toBeNull(); // no email saved
    expect(prepareAction(mail({ subject: " " }), owner)).toBeNull();
    expect(prepareAction(mail(), member)).toBeNull();
    expect(prepareAction(mail(), { ...owner, off: ["emails"] })).toBeNull();
  });

  test("a lead can be emailed at the address they typed on your page", () => {
    const leads = [
      { id: "web-1", name: "Zody", company: "—", need: "you", value: 25000, source: "Website", quality: "warm", stage: "new", next: "", added: "", note: "Contact: zody@mail.com" },
      { id: "web-2", name: "Phone only", company: "—", need: "", value: 0, source: "Website", quality: "warm", stage: "new", next: "", added: "", note: "Contact: 98765 43210" },
      { id: "l-3", name: "Lost one", company: "", need: "", value: 0, source: "Referral", quality: "cold", stage: "lost", next: "", added: "", email: "x@y.in" },
    ] as Lead[];
    const env = { ...owner, leads };
    expect(prepareAction(mail({ clientId: undefined, leadId: "web-1" }), env)).toMatchObject({ type: "email", to: "zody@mail.com", client: "Zody", leadId: "web-1" });
    expect(prepareAction(mail({ clientId: undefined, leadId: "web-2" }), env)).toBeNull();
    expect(prepareAction(mail({ clientId: undefined, leadId: "l-3" }), env)).toBeNull();
  });

  test("changes to Autopilot show only what really changes", () => {
    const env = { ...owner, auto: { reminders: "ask", summary: true } };
    expect(prepareAction({ type: "autopilot", summary: "Chase late invoices", followUp: "reminders", mode: "auto" }, env)).toMatchObject({
      type: "autopilot", patch: { reminders: "auto" }, changes: [{ label: "Payment reminders", from: "Ask me", to: "Autopilot" }],
    });
    const all = prepareAction({ type: "autopilot", summary: "All on", followUp: "all", mode: "ask", morning: false }, env);
    expect(all).toMatchObject({ patch: { enquiries: "ask", papers: "ask", meetings: "ask", reviews: "ask", summary: false } });
    expect(all && "patch" in all && "reminders" in all.patch).toBe(false); // already Ask me
    expect(prepareAction({ type: "autopilot", summary: "Pause", paused: true }, env)).toMatchObject({ patch: { paused: true } });
    expect(prepareAction({ type: "autopilot", summary: "Nothing", followUp: "reminders", mode: "ask" }, env)).toBeNull();
    expect(prepareAction({ type: "autopilot", summary: "Pause", paused: true }, { ...member, auto: {} })).toBeNull();
  });

  test("Send now / Stop only for an email Lee really has waiting", () => {
    const waiting = [
      { id: "m1", kind: "reminder" as const, status: "held" as const, subject: "Friendly reminder", to: "rahul@acme.in", client: "Acme Foods" },
      { id: "m2", kind: "reminder" as const, status: "sent" as const, subject: "Old", to: "rahul@acme.in", client: null },
    ];
    expect(prepareAction({ type: "outbox", summary: "Send it", mailId: "m1", op: "send" }, { ...owner, waiting })).toMatchObject({ type: "outbox", op: "send", to: "Acme Foods (rahul@acme.in)" });
    expect(prepareAction({ type: "outbox", summary: "Stop it", mailId: "m2", op: "stop" }, { ...owner, waiting })).toBeNull();
    expect(prepareAction({ type: "outbox", summary: "Made up", mailId: "nope", op: "send" }, { ...owner, waiting })).toBeNull();
  });
});
