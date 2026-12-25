import { afterAll, describe, expect, test } from "bun:test";
import { sendEmail } from "@/server/email";

// Lee's emails go through Resend: checked against a local stand-in for its API.
const seen: { headers: Headers; body: Record<string, unknown> }[] = [];
let reply: () => Response = () => Response.json({ id: "re_123" });
const server = Bun.serve({ port: 0, async fetch(req) { seen.push({ headers: req.headers, body: (await req.json()) as Record<string, unknown> }); return reply(); } });
process.env["RESEND_BASE_URL"] = `http://localhost:${server.port}`;
afterAll(() => { server.stop(true); delete process.env["RESEND_BASE_URL"]; delete process.env["RESEND_API_KEY"]; });

describe("sendEmail", () => {
  test("not set up: says so and sends nothing", async () => {
    delete process.env["RESEND_API_KEY"];
    expect(await sendEmail({ fromName: "Pixel", to: "a@b.in", subject: "s", text: "t", key: "k" })).toMatchObject({ ok: false });
    expect(seen).toHaveLength(0);
  });
  test("sends from the studio via Quicklee, replies to the owner, one key per outbox row", async () => {
    process.env["RESEND_API_KEY"] = "re_test";
    expect(await sendEmail({ fromName: 'Pixel "Co"', to: "rahul@acme.in", replyTo: "owner@pixel.in", subject: "Friendly reminder", text: "Hi", key: "row-1" })).toEqual({ ok: true, id: "re_123" });
    const { headers, body } = seen.at(-1)!;
    expect(headers.get("authorization")).toBe("Bearer re_test");
    expect(headers.get("idempotency-key")).toBe("row-1");
    expect(body).toEqual({ from: "Pixel Co via Quicklee <lee@quicklee.pro>", to: ["rahul@acme.in"], subject: "Friendly reminder", text: "Hi", reply_to: "owner@pixel.in" });
  });
  test("a refusal or a bad address comes back as a failure, never a throw", async () => {
    reply = () => Response.json({ name: "validation_error", message: "The quicklee.pro domain is not verified" }, { status: 403 });
    expect(await sendEmail({ fromName: "P", to: "rahul@acme.in", subject: "s", text: "t", key: "k2" })).toEqual({ ok: false, error: "Resend 403: The quicklee.pro domain is not verified" });
    expect(await sendEmail({ fromName: "P", to: "not an email", subject: "s", text: "t", key: "k3" })).toMatchObject({ ok: false });
  });
});
