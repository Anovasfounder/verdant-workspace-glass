import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { verifyZoom, zoomChallenge } from "@/server/oauth";

const secret = "zoom-secret-token";
const sign = (ts: string, body: string) => `v0=${createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex")}`;

describe("Zoom webhook", () => {
  const body = '{"event":"app_deauthorized","payload":{"user_id":"abc"}}';
  const now = 1_798_000_000_000, ts = String(now / 1000);
  test("accepts Zoom's signature, refuses tampered, old or missing ones", () => {
    expect(verifyZoom(body, ts, sign(ts, body), secret, now)).toBe(true);
    expect(verifyZoom(body, String(now), sign(String(now), body), secret, now)).toBe(true);
    expect(verifyZoom(body + " ", ts, sign(ts, body), secret, now)).toBe(false);
    expect(verifyZoom(body, ts, sign(ts, body), secret, now + 6 * 60_000)).toBe(false);
    expect(verifyZoom(body, null, sign(ts, body), secret, now)).toBe(false);
    expect(verifyZoom(body, ts, "v0=nope", secret, now)).toBe(false);
  });
  test("answers the address check", () => {
    expect(zoomChallenge("plain", secret)).toEqual({ plainToken: "plain", encryptedToken: createHmac("sha256", secret).update("plain").digest("hex") });
  });
});
