// End-to-end encryption for chats: the pure crypto, on the browser's WebCrypto (no server imports,
// unit-tested). How the pieces fit is in drizzle/0017_chat_e2e.sql.
//
// - Each browser has a P-256 key pair. The private key is created non-extractable and never leaves it.
// - Each conversation has 256-bit chat keys. One is wrapped for every participant with AES-GCM under
//   a key from ECDH(sender private, recipient public) + HKDF, bound to the conversation, the key id
//   and both public keys.
// - A message body is sealed as "e2e1.<key id>.<iv>.<ciphertext>": AES-GCM with the chat key and the
//   conversation + message id as associated data, so a body can't be moved to another message.
// - A file is encrypted with its own random key before upload; that key travels inside the sealed message.

const enc = new TextEncoder(),
  dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;
const SALT = enc.encode("quicklee-chat-e2e-v1");
export const SEALED =
  /^e2e1\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{24,})$/;

export function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(
    s.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (s.length % 4)) % 4),
  );
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const random = (n: number) =>
  globalThis.crypto.getRandomValues(new Uint8Array(n));

/* ---------------- device keys ---------------- */

export interface DeviceKey {
  privateKey: CryptoKey;
  publicKey: string;
}

export async function newDeviceKey(): Promise<DeviceKey> {
  const pair = await subtle().generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveBits"],
  );
  return {
    privateKey: pair.privateKey,
    publicKey: b64(
      new Uint8Array(await subtle().exportKey("raw", pair.publicKey)),
    ),
  };
}

async function pairKey(me: CryptoKey, theirs: string, info: string) {
  const pub = await subtle().importKey(
    "raw",
    unb64(theirs),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const shared = await subtle().deriveBits(
    { name: "ECDH", public: pub },
    me,
    256,
  );
  const hkdf = await subtle().importKey("raw", shared, "HKDF", false, [
    "deriveKey",
  ]);
  return subtle().deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: SALT, info: enc.encode(info) },
    hkdf,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const wrapInfo = (chat: string, keyId: string, from: string, to: string) =>
  `wrap|${chat}|${keyId}|${from}|${to}`;

/* ---------------- chat keys ---------------- */

export const newChatKey = () => random(32);

/** A chat key, wrapped by `me` (public key `mine`) for the device with public key `to`: "iv.ciphertext". */
export async function wrapChatKey(
  key: Uint8Array<ArrayBuffer>,
  me: DeviceKey,
  to: string,
  chat: string,
  keyId: string,
): Promise<string> {
  const iv = random(12);
  const k = await pairKey(
    me.privateKey,
    to,
    wrapInfo(chat, keyId, me.publicKey, to),
  );
  return `${b64(iv)}.${b64(new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, k, key)))}`;
}

/** Opens a key wrapped for this device by the device with public key `from`. Throws if it was tampered with. */
export async function unwrapChatKey(
  wrapped: string,
  me: DeviceKey,
  from: string,
  chat: string,
  keyId: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const [iv, ct] = wrapped.split(".");
  const k = await pairKey(
    me.privateKey,
    from,
    wrapInfo(chat, keyId, from, me.publicKey),
  );
  const key = new Uint8Array(
    await subtle().decrypt({ name: "AES-GCM", iv: unb64(iv!) }, k, unb64(ct!)),
  );
  if (key.length !== 32) throw Error("bad key");
  return key;
}

/* ---------------- messages ---------------- */

/** An encrypted file's key, type and real name: these travel only inside the sealed message. */
export interface FileSecret {
  k: string;
  i: string;
  m: string;
  n: string;
  s: number;
}
/** What a sealed body holds: the text, and the file's secret when it has one. */
export interface Payload {
  t: string;
  f?: FileSecret;
}

const aad = (chat: string, id: string, keyId: string) =>
  enc.encode(`msg|${chat}|${id}|${keyId}`);
const aesKey = (raw: Uint8Array<ArrayBuffer>, use: KeyUsage[]) =>
  subtle().importKey("raw", raw, "AES-GCM", false, use);

export const isSealed = (body: string) => SEALED.test(body);
export const sealedKeyId = (body: string) => SEALED.exec(body)?.[1] ?? null;

export async function seal(
  payload: Payload,
  key: Uint8Array<ArrayBuffer>,
  keyId: string,
  chat: string,
  id: string,
): Promise<string> {
  const iv = random(12);
  const ct = await subtle().encrypt(
    { name: "AES-GCM", iv, additionalData: aad(chat, id, keyId) },
    await aesKey(key, ["encrypt"]),
    enc.encode(JSON.stringify(payload)),
  );
  return `e2e1.${keyId}.${b64(iv)}.${b64(new Uint8Array(ct))}`;
}

export async function open(
  body: string,
  key: Uint8Array<ArrayBuffer>,
  chat: string,
  id: string,
): Promise<Payload> {
  const m = SEALED.exec(body);
  if (!m) throw Error("not sealed");
  const pt = await subtle().decrypt(
    { name: "AES-GCM", iv: unb64(m[2]!), additionalData: aad(chat, id, m[1]!) },
    await aesKey(key, ["decrypt"]),
    unb64(m[3]!),
  );
  const p = JSON.parse(dec.decode(pt)) as Payload;
  if (typeof p?.t !== "string") throw Error("bad payload");
  if (
    p.f &&
    !(
      typeof p.f.k === "string" &&
      typeof p.f.i === "string" &&
      typeof p.f.m === "string" &&
      typeof p.f.n === "string" &&
      typeof p.f.s === "number"
    )
  )
    throw Error("bad file");
  return p;
}

/* ---------------- files ---------------- */

export async function encryptFile(
  data: ArrayBuffer,
  mime: string,
  name: string,
): Promise<{ blob: Blob; secret: FileSecret }> {
  const key = random(32),
    iv = random(12);
  const ct = await subtle().encrypt(
    { name: "AES-GCM", iv },
    await aesKey(key, ["encrypt"]),
    data,
  );
  return {
    blob: new Blob([ct], { type: "application/octet-stream" }),
    secret: { k: b64(key), i: b64(iv), m: mime, n: name, s: data.byteLength },
  };
}

export async function decryptFile(
  data: ArrayBuffer,
  secret: FileSecret,
): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await subtle().decrypt(
      { name: "AES-GCM", iv: unb64(secret.i) },
      await aesKey(unb64(secret.k), ["decrypt"]),
      data,
    ),
  );
}

/* ---------------- security code ---------------- */

/**
 * 60 digits in 12 groups, the same on every screen in the conversation while the same devices are
 * in it. Comparing it (in person, on a call) proves no one else's key was slipped in.
 */
export async function securityCode(
  chat: string,
  publicKeys: string[],
): Promise<string[]> {
  const input = enc.encode(
    `code|${chat}|${[...new Set(publicKeys)].sort().join("|")}`,
  );
  const h = new Uint8Array(await subtle().digest("SHA-512", input));
  return Array.from({ length: 12 }, (_, g) => {
    let n = 0;
    for (let i = 0; i < 5; i++) n = (n * 256 + h[g * 5 + i]!) % 100000;
    return String(n).padStart(5, "0");
  });
}
