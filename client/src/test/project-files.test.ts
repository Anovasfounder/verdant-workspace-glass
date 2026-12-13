import { describe, expect, it, mock } from "bun:test";

mock.module("server-only", () => ({}));
process.env["SUPABASE_SECRET_KEY"] = "secret";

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
    for (const bad of ["../x", "a\\b", "a\nb", "evil\u202egpj.exe", ""]) expect(files.FILE_NAME_RE.test(bad)).toBe(false);
  });

  it("ties an object key to who uploaded what, so a finished upload can't point elsewhere", () => {
    const a = storage.objectKey(["user", "p-1", "f-1", "a.pdf", 10]);
    expect(a).toMatch(/^pf\/[a-f0-9]{64}$/);
    expect(storage.objectKey(["user", "p-1", "f-1", "a.pdf", 10])).toBe(a);
    expect(storage.objectKey(["other", "p-1", "f-1", "a.pdf", 10])).not.toBe(a);
    expect(storage.objectKey(["user", "p-1", "f-1", "a.pdf", 11])).not.toBe(a);
  });

  it("caps files at the Supabase free plan's 50 MB", () => {
    expect(files.MAX_FILE_BYTES).toBe(52_428_800);
  });
});
