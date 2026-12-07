import { describe, expect, it } from "bun:test";
import { deviceSession, stageSteps, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { deviceLabel, placeFrom } from "@/lib/device-label";
import { newSecret, pairCode, sha256, TOKEN_RE } from "@/server/client-access";

const view: ClientView = {
  studio: "Arjun Studio",
  permissions: ["projects", "payments"],
  client: { id: "c-1", name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in" },
  projects: [{
    id: "p-1", name: "Online store", type: "E-commerce", status: "active", stage: "Frontend", progress: 55,
    startDate: "2026-11-02", dueDate: "2027-01-12", createdAt: "2026-11-01T10:00:00Z", deliverables: ["Store"],
    revisions: 3, revisionsUsed: 1, lead: "Priya Nair", requirements: [{ text: "UPI checkout", done: true }, { text: "Order emails", done: false }],
    quote: { items: [{ id: "q", label: "Build", qty: 1, rate: 100000 }], gst: true, discount: 0 },
    milestones: [{ id: "m1", label: "Advance", share: 50, due: "", status: "paid" }, { id: "m2", label: "Launch", share: 50, due: "12 Jan", status: "due" }],
    paymentTerms: "Net 7",
  }],
};

describe("client portal from a shared link", () => {
  it("shows the client's live project", () => {
    const w = toClientWorkspace(view);
    expect(w.client.user).toEqual({ name: "Asha Rao", company: "Asha Foods", freelancer: "Arjun Studio", email: "asha@ashafoods.in" });
    expect(w.client.project).toEqual({ name: "Online store", progress: 55, start: "2 Nov", due: "12 Jan", revisionsUsed: 1, revisionsIncluded: 3 });
    expect(w.clientProjects.project?.lead).toBe("Priya Nair");
  });
  it("turns stages into steps, with the must-haves on the current one", () => {
    const w = toClientWorkspace(view);
    expect(w.client.milestones.filter((s) => s.done).map((s) => s.name)).toEqual(["Discovery", "Design"]);
    const current = w.clientProjects.phases.find((p) => p.status === "current")!;
    expect(current.name).toBe("Frontend");
    expect(current.tasks.map((t) => t.name)).toEqual(["UPI checkout", "Order emails"]);
    expect(stageSteps("Launch", "completed").every((s) => s.done)).toBe(true);
    expect(stageSteps("Copywriting", "active").at(-1)).toMatchObject({ name: "Copywriting", current: true });
  });
  it("adds the payment plan only when money is shared", () => {
    const w = toClientWorkspace(view);
    expect(w.clientPayments.plan.map((i) => i.amount)).toEqual([59000, 59000]);
    expect(w.client.amountDue).toEqual({ amount: 59000, invoice: "Launch", due: "12 Jan", paid: 59000 });
    const noMoney = toClientWorkspace({ ...view, projects: [{ ...view.projects[0]!, quote: null, milestones: null }] });
    expect(noMoney.clientPayments.plan).toEqual([]);
    expect(noMoney.client.amountDue).toBeNull();
    expect(noMoney.clientPayments.project).toBeNull();
  });
  it("shows an empty portal when nothing is shared yet", () => {
    const w = toClientWorkspace({ ...view, projects: [] });
    expect(w.client.project).toBeNull();
    expect(w.clientProjects.phases).toEqual([]);
  });
  it("runs as a client session with no account behind it", () => {
    expect(deviceSession(view)).toMatchObject({ kind: "client", clientId: "c-1", userId: null, accountId: "portal-c-1" });
  });
});

describe("link and device secrets", () => {
  it("makes 256-bit url-safe secrets", () => {
    const a = newSecret(), b = newSecret();
    expect(TOKEN_RE.test(a)).toBe(true);
    expect(a).not.toBe(b);
  });
  it("stores only a hash", async () => {
    expect(await sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("makes four-digit codes", () => {
    for (let i = 0; i < 50; i++) expect(pairCode()).toMatch(/^\d{4}$/);
  });
});

describe("approval prompt details", () => {
  it("names the browser and device", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari on iPhone");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("Edge on Windows");
    expect(deviceLabel("")).toBe("A browser");
  });
  it("reads the place from Vercel's headers", () => {
    expect(placeFrom("New%20Delhi", "IN")).toBe("New Delhi, IN");
    expect(placeFrom(null, null)).toBe("");
    expect(placeFrom("%E0%A4", "IN")).toBe("IN");
  });
});
