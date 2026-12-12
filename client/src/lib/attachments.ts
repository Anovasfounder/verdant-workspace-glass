export const MAX_BYTES = 25_000_000;
export const mediaMimes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/ogg",
];
export type Attachment = {
  name: string;
  size: number;
  type: "image" | "video" | "file";
};
/** `secret`: the file is end-to-end encrypted; the browser fetches and decrypts it with this key. */
export type DisplayAttachment = Attachment & { url: string; secret?: import("./e2e/crypto").FileSecret };
export const readableSize = (size: number) =>
  size < 1024
    ? size + " B"
    : size < 1048576
      ? Math.ceil(size / 1024) + " KB"
      : (size / 1048576).toFixed(1) + " MB";

// Inline rendering requires a known media signature and a matching stored MIME type.
export function mediaType(bytes: Uint8Array, mime: string): Attachment["type"] {
  const sig = (offset: number, ...prefix: number[]) =>
    prefix.every((b, i) => bytes[offset + i] === b);
  const chars = (a: number, n: number) =>
    String.fromCharCode(...bytes.slice(a, a + n));
  switch (mime.toLowerCase()) {
    case "image/jpeg":
      if (sig(0, 255, 216, 255)) return "image";
      break;
    case "image/png":
      if (sig(0, 137, 80, 78, 71, 13, 10, 26, 10)) return "image";
      break;
    case "image/gif":
      if (["GIF89a", "GIF87a"].includes(chars(0, 6))) return "image";
      break;
    case "image/webp":
      if (chars(0, 4) === "RIFF" && chars(8, 4) === "WEBP") return "image";
      break;
    case "image/avif":
      if (chars(4, 4) === "ftyp" && ["avif", "avis"].includes(chars(8, 4)))
        return "image";
      break;
    case "video/webm":
      if (sig(0, 26, 69, 223, 163)) return "video";
      break;
    case "video/mp4":
    case "video/quicktime":
      if (chars(4, 4) === "ftyp") return "video";
      break;
    case "video/ogg":
      if (chars(0, 4) === "OggS") return "video";
      break;
  }
  return "file";
}
export function fileUrl(client: string, portal: boolean, message: string) {
  return (
    "/api/chat/file?" +
    new URLSearchParams({ client, portal: portal ? "1" : "0", message })
  );
}
