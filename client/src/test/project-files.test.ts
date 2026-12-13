import { describe, expect, it, mock } from "bun:test";

mock.module("server-only", () => ({}));
process.env["R2_ACCOUNT_ID"] = "acct";
process.env["R2_ACCESS_KEY_ID"] = "id";
process.env["R2_SECRET_ACCESS_KEY"] = "secret";
process.env["R2_BUCKET"] = "quicklee-files";

const files = await import("@/lib/project-files");
const storage = await import("@/server/project-storage");

describe("project files", () => {
  it("guesses a kind from the name", () => {
    expect(files.guessKind("Acme NDA.pdf")).toBe("nda");
    expect(files.guessKind("Service agreement v2.pdf")).toBe("contract");
    expect(files.guessKind("Homepage.png")).toBe("design");
    expect(files.guessKind("notes.txt")).toBe("other");
  });

  it("previews raster images only, never SVG or HTML", () => {
    expect(files.previewable("image/png")).toBe(true);
    expect(files.previewable("image/svg+xml")).toBe(false);
    expect(files.previewable("text/html")).toBe(false);
  });

  it("refuses names that could break paths or display", () => {
    expect(files.FILE_NAME_RE.test("Logo final (2).ai")).toBe(true);
    for (const bad of ["../x", "a\\b", "a\nb", "evil‮gpj.exe", ""]) expect(files.FILE_NAME_RE.test(bad)).toBe(false);
  });

  it("ties an object key to who uploaded what, so a finished upload can't point elsewhere", () => {
    const a = storage.objectKey(["user", "p-1", "f-1", "a.pdf", 10]);
    expect(a).toMatch(/^pf\/[a-f0-9]{64}$/);
    expect(storage.objectKey(["user", "p-1", "f-1", "a.pdf", 10])).toBe(a);
    expect(storage.objectKey(["other", "p-1", "f-1", "a.pdf", 10])).not.toBe(a);
    expect(storage.objectKey(["user", "p-1", "f-1", "a.pdf", 11])).not.toBe(a);
  });

  it("signs short-lived links that download under the file's own name", async () => {
    const url = new URL(await storage.downloadUrl("pf/abc", "Brand book “final”.pdf"));
    expect(url.host).toBe("acct.r2.cloudflarestorage.com");
    expect(url.pathname).toBe("/quicklee-files/pf/abc");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[a-f0-9]{64}$/);
    expect(url.searchParams.get("response-content-disposition")).toStartWith("attachment;");
    expect(url.searchParams.get("response-content-type")).toBe("application/octet-stream");
    const inline = new URL(await storage.downloadUrl("pf/abc", "shot.png", true));
    expect(inline.searchParams.get("response-content-disposition")).toStartWith("inline;");
    expect(new URL(await storage.uploadUrl("pf/abc")).searchParams.get("X-Amz-Expires")).toBe("900");
  });
});
