import { describe, expect, it } from "bun:test";
import {
  b64,
  decryptFile,
  encryptFile,
  isSealed,
  newChatKey,
  newDeviceKey,
  open,
  seal,
  sealedKeyId,
  securityCode,
  unb64,
  unwrapChatKey,
  wrapChatKey,
} from "@/lib/e2e/crypto";

const chat = "c-asha",
  keyId = crypto.randomUUID();

describe("chat end-to-end encryption", () => {
  it("base64url round-trips any bytes", () => {
    const bytes = crypto.getRandomValues(new Uint8Array(70_000));
    expect(unb64(b64(bytes))).toEqual(bytes);
    expect(b64(bytes)).not.toMatch(/[+/=]/);
  });

  it("makes device keys whose private half can't be exported", async () => {
    const d = await newDeviceKey();
    expect(d.publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    expect(d.privateKey.extractable).toBe(false);
    await expect(
      crypto.subtle.exportKey("pkcs8", d.privateKey),
    ).rejects.toThrow();
  });

  it("wraps a chat key for another device, and only that device opens it", async () => {
    const studio = await newDeviceKey(),
      client = await newDeviceKey(),
      outsider = await newDeviceKey();
    const key = newChatKey();
    const wrapped = await wrapChatKey(
      key,
      studio,
      client.publicKey,
      chat,
      keyId,
    );
    expect(wrapped).toMatch(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/);
    expect(
      await unwrapChatKey(wrapped, client, studio.publicKey, chat, keyId),
    ).toEqual(key);
    await expect(
      unwrapChatKey(wrapped, outsider, studio.publicKey, chat, keyId),
    ).rejects.toThrow();
    // Claiming another sender, conversation or key id fails.
    await expect(
      unwrapChatKey(wrapped, client, outsider.publicKey, chat, keyId),
    ).rejects.toThrow();
    await expect(
      unwrapChatKey(wrapped, client, studio.publicKey, "c-other", keyId),
    ).rejects.toThrow();
    await expect(
      unwrapChatKey(
        wrapped,
        client,
        studio.publicKey,
        chat,
        crypto.randomUUID(),
      ),
    ).rejects.toThrow();
  });

  it("seals a message the server can store but not read", async () => {
    const key = newChatKey();
    const body = await seal(
      { t: "नमस्ते, the logo looks great 🎉" },
      key,
      keyId,
      chat,
      "m1",
    );
    expect(isSealed(body)).toBe(true);
    expect(sealedKeyId(body)).toBe(keyId);
    expect(body).not.toContain("logo");
    expect((await open(body, key, chat, "m1")).t).toBe(
      "नमस्ते, the logo looks great 🎉",
    );
  });

  it("refuses a body moved to another message or opened with the wrong key", async () => {
    const key = newChatKey();
    const body = await seal({ t: "hi" }, key, keyId, chat, "m1");
    await expect(open(body, key, chat, "m2")).rejects.toThrow();
    await expect(open(body, key, "c-other", "m1")).rejects.toThrow();
    await expect(open(body, newChatKey(), chat, "m1")).rejects.toThrow();
    await expect(
      open(body.slice(0, -2) + "AA", key, chat, "m1"),
    ).rejects.toThrow();
  });

  it("fits a 4000-character message in the database's 24000-character limit", async () => {
    const body = await seal(
      { t: "🎉".repeat(4000) },
      newChatKey(),
      keyId,
      chat,
      crypto.randomUUID(),
    );
    expect(body.length).toBeLessThanOrEqual(24000);
  });

  it("encrypts files with their own key", async () => {
    const data = crypto.getRandomValues(new Uint8Array(5000));
    const { blob, secret } = await encryptFile(
      data.buffer,
      "image/png",
      "logo.png",
    );
    expect(blob.size).toBe(5016);
    expect(secret).toMatchObject({ m: "image/png", n: "logo.png", s: 5000 });
    expect(await decryptFile(await blob.arrayBuffer(), secret)).toEqual(data);
    await expect(
      decryptFile(await blob.arrayBuffer(), {
        ...secret,
        k: b64(newChatKey()),
      }),
    ).rejects.toThrow();
  });

  it("gives everyone in the chat the same security code, and a new one when a device joins", async () => {
    const [a, b, c] = await Promise.all([
      newDeviceKey(),
      newDeviceKey(),
      newDeviceKey(),
    ]);
    const one = await securityCode(chat, [a.publicKey, b.publicKey]);
    expect(one).toHaveLength(12);
    expect(one.every((g) => /^\d{5}$/.test(g))).toBe(true);
    expect(await securityCode(chat, [b.publicKey, a.publicKey])).toEqual(one);
    expect(
      await securityCode(chat, [a.publicKey, b.publicKey, c.publicKey]),
    ).not.toEqual(one);
  });
});
