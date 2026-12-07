import { mock } from "bun:test";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("", { url: "http://localhost" });
Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage });

// Next.js resolves "server-only" per bundle (empty on the server, an error in client bundles).
// Bun has no such bundles, so tests that load server modules get the empty version.
mock.module("server-only", () => ({}));
