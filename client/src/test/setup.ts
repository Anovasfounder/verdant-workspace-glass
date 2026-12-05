import { JSDOM } from "jsdom";

const { window } = new JSDOM("", { url: "http://localhost" });
Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage });
