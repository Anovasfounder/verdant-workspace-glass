import { describe, expect, test } from "bun:test";
import { thanksMail, welcomeMail, TOUR } from "@/server/brand-mail-words";
import { mailPage } from "@/server/mail-design";

describe("Quicklee's own emails", () => {
  test("the welcome greets by first name only when it's a plain name, and carries the tour", () => {
    const m = welcomeMail("Asha Rao");
    expect(m.subject).toBe("Welcome to Quicklee, Asha");
    expect(m.html).toContain("Hi Asha, your ");
    for (const s of TOUR) expect(m.html).toContain(s.title);
    expect(m.text).toContain("1. Add your first client");
    expect(welcomeMail("<script>x</script>").subject).toBe("Welcome to Quicklee");
    expect(welcomeMail("<script>x</script>").html).not.toContain("<script>x");
  });
  test("the thank-you names the plan, amount and end date, and marks test payments", () => {
    const m = thanksMail({ name: "Asha", plan: "Pro", cycle: "monthly", amount: "₹799", ends: "2027-01-25T00:00:00Z", receipt: "https://rzp.io/i/x", test: false });
    expect(m.subject).toBe("Thank you for choosing Quicklee Pro");
    expect(m.html).toContain("₹799");
    expect(m.html).toContain("25 January 2027");
    expect(m.html).toContain("https://rzp.io/i/x");
    expect(thanksMail({ name: "", plan: "Pro", cycle: "yearly", amount: "₹7,990", ends: null, receipt: null, test: true }).subject).toStartWith("[Test]");
  });
  test("words passed into the design are escaped", () => {
    const h = mailPage({ title: "<t>", preheader: "<p>", hero: "code", heroAlt: '"a"', eyebrow: "<e>", heading: ["<a>", "<b>", ""], intro: "", body: "", why: "<w>" });
    expect(h).not.toMatch(/<(t|p|e|a|b|w)>/);
    expect(h).toContain("&lt;b&gt;");
  });
});
