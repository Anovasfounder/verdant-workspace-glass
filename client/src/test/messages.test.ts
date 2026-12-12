import { describe, expect, it } from "bun:test";
import { dayLabel, mergePending, toClientMsg, toStudioMsg, toThread, unreadCount, type Message } from "@/lib/messages";

const at = (iso: string) => new Date(iso).toISOString();
const msg = (p: Partial<Message> & Pick<Message, "id">): Message => ({
  sender: "studio", author: "Arjun", kind: "text", body: "Hi", round: null, status: null, createdAt: at("2026-12-12T10:00:00"), readAt: null, ...p,
});

describe("messages", () => {
  it("labels days the way people say them", () => {
    const now = new Date("2026-12-12T18:00:00");
    expect(dayLabel(at("2026-12-12T09:00:00"), now)).toBe("Today");
    expect(dayLabel(at("2026-12-11T23:59:00"), now)).toBe("Yesterday");
    expect(dayLabel(at("2026-12-08T09:00:00"), now)).toBe("8 Dec");
    expect(dayLabel(at("2025-12-08T09:00:00"), now)).toBe("8 Dec 2025");
  });

  it("shows the studio's own messages as 'me' in Chats", () => {
    expect(toStudioMsg(msg({ id: "a" }))).toMatchObject({ id: "a", from: "me", kind: "normal", text: "Hi" });
    expect(toStudioMsg(msg({ id: "b", sender: "client" })).from).toBe("them");
    expect(toStudioMsg(msg({ id: "c", kind: "revision", round: 2, status: "done", body: "Logo" }))).toMatchObject({ kind: "revision", round: 2, status: "done" });
    expect(toStudioMsg(msg({ id: "d" }))).not.toHaveProperty("round");
  });

  it("counts only the client's unread messages for the studio", () => {
    const t = toThread({ clientId: "asha", name: "Asha", company: "Asha Foods", tint: "mint", project: null, messages: [
      msg({ id: "1", sender: "client" }), msg({ id: "2", sender: "client", readAt: at("2026-12-12T11:00:00") }), msg({ id: "3" }),
    ] });
    expect(t).toMatchObject({ id: "asha", unread: 1, project: "No project yet" });
    expect(unreadCount([])).toBe(0);
  });

  it("shows the client's own messages as 'me' in their portal, in their words", () => {
    expect(toClientMsg(msg({ id: "a", sender: "client" })).from).toBe("me");
    expect(toClientMsg(msg({ id: "b", kind: "update", body: "Design approved" })).text).toBe("Update · Design approved");
    expect(toClientMsg(msg({ id: "c", kind: "revision", round: 1, status: "open" }))).toMatchObject({ kind: "revision", round: 1, status: "requested" });
    expect(toClientMsg(msg({ id: "d", kind: "revision", round: 1, status: "done" })).status).toBe("done");
  });

  it("keeps a message that's still sending when a refresh lands, without duplicates", () => {
    const server = [msg({ id: "1" })];
    const sending = msg({ id: "2" });
    expect(mergePending(server, [sending]).map((m) => m.id)).toEqual(["1", "2"]);
    expect(mergePending([...server, sending], [sending]).map((m) => m.id)).toEqual(["1", "2"]);
    expect(mergePending(server, [])).toBe(server);
  });
});
