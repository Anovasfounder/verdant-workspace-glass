import { describe, expect, test } from "bun:test";
import type { ClientProfile } from "@/data/clients";
import type { Member } from "@/data/team";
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
