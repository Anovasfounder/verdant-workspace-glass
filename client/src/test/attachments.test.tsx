import { expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Attachment } from "@/components/portal/Attachment";
import { mediaType, MAX_BYTES, fileUrl } from "@/lib/attachments";
import { pendingFile } from "@/server/chat-storage";

it("enforces the file size and filename boundary before signing", () => {
  const valid = { name: "Design v2.pdf", size: 25_000_000 };
  expect(MAX_BYTES).toBe(valid.size);
  expect(pendingFile.parse(valid)).toEqual(valid);
  for (const item of [
    { size: 0 },
    { size: MAX_BYTES + 1 },
    { name: "../secret" },
    { name: "a\r\nb" },
    { name: "x\\y" },
  ]) {
    expect(pendingFile.safeParse({ ...valid, ...item }).success).toBe(false);
  }
});
it("requires matching media bytes for inline presentation", () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(mediaType(png, "image/png")).toBe("image");
  expect(mediaType(png, "video/mp4")).toBe("file");
  expect(mediaType(new TextEncoder().encode("0000ftypisom"), "video/mp4")).toBe(
    "video",
  );
  expect(mediaType(new TextEncoder().encode("<html>"), "image/jpeg")).toBe(
    "file",
  );
  expect(mediaType(new TextEncoder().encode("<svg>"), "image/svg+xml")).toBe(
    "file",
  );
});
it("renders private image previews, lazy video players and download cards", () => {
  const url = fileUrl("client-1", true, "message-1");
  const html = (type: "video" | "image" | "file") =>
    renderToStaticMarkup(
      <Attachment file={{ type, name: "design", size: 42, url }} />,
    );
  expect(html("image")).toContain("<img");
  expect(html("video")).toContain("<video");
  expect(html("video")).toContain("controls");
  expect(html("video")).toContain('preload="none"');
  expect(html("file")).not.toContain("<video");
  expect(html("file")).toContain("download=1");
  expect(html("file")).toContain("portal=1");
  expect(html("file")).toContain("message=message-1");
});
