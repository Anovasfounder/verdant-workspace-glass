import { describe, expect, test } from "bun:test";
import type { ClientProfile } from "@/data/clients";
import { leeSnapshot } from "@/data/lee-snapshot";
import { emptyWorkspace } from "@/data/workspace";

const asha = {
  id: "asha", name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in", phone: "98200 11111", city: "Pune",
  status: "active", since: "Mar 2026", billed: 60000, outstanding: 24000, tags: ["retainer"], notes: "Prefers WhatsApp",
  project: { name: "Online store", stage: "Backend", progress: 60, due: "12 Dec" },
} as ClientProfile;

describe("leeSnapshot: client details", () => {
  test("someone who may open Clients gives Lee each client's details", () => {
    const s = leeSnapshot("freelancer", { name: "Arjun", data: emptyWorkspace, projects: [], clients: [asha], clientDetails: true });
    for (const bit of ["asha@ashafoods.in", "98200 11111", "city Pune", "client since Mar 2026", "billed ₹60,000", "Online store (Backend, 60%, due 12 Dec)", "tags retainer", "notes: Prefers WhatsApp", "owes ₹24,000", "[id: asha]"])
      expect(s).toContain(bit);
  });

  test("a teammate without Clients gets names and ids only", () => {
    const s = leeSnapshot("freelancer", { name: "Sam", data: emptyWorkspace, projects: [], clients: [asha], clientDetails: false });
    expect(s).toContain("Asha Foods · contact Asha Rao [id: asha]");
    expect(s).not.toContain("asha@ashafoods.in");
    expect(s).not.toContain("Prefers WhatsApp");
  });
});
