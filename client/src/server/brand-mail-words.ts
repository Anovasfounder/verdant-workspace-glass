// The words of the welcome and thank-you emails (pure, so tests and the preview script can draw them).
import { SITE, button, details, esc, mailPage, tour } from "./mail-design";

const firstName = (name: string) => {
  const f = name.trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'-]{0,29}$/u.test(f) ? f : "";
};

export const TOUR = [
  { icon: "users", title: "Add your first client", text: "Give them a private portal link. They see progress, files and invoices without making an account.", href: `${SITE}/clients` },
  { icon: "documents", title: "Send a proposal or invoice", text: "Lee drafts it from your project. You check it and send it in a minute.", href: `${SITE}/documents` },
  { icon: "wand", title: "Ask Lee anything", text: "\u201cWhat\u2019s unpaid?\u201d or \u201cBook a call with Acme on Friday.\u201d He answers from your real work.", href: SITE },
  { icon: "megaphone", title: "Share your page", text: "One link with your services and reviews, so new clients can reach you.", href: `${SITE}/marketing` },
];

export function welcomeMail(name: string) {
  const f = firstName(name);
  const subject = f ? `Welcome to Quicklee, ${f}` : "Welcome to Quicklee";
  const html = mailPage({
    title: subject, preheader: "Four small steps to get your workspace going.",
    hero: "welcome", heroAlt: "Your Quicklee workspace: an invoice paid, a new enquiry and Lee's list for today",
    eyebrow: "Welcome", heading: [f ? `Hi ${f}, your ` : "Your ", "workspace", " is ready"],
    intro: "Clients, projects, documents and payments, all in one calm place. Here\u2019s how to get going in about ten minutes.",
    body: tour(TOUR) + button(SITE, "Open my workspace"),
    note: `Stuck anywhere? Ask Lee inside your workspace, or <a href="${SITE}/contact" style="color:#0E9F6E;font-weight:700;text-decoration:none;">write to us</a>. A real person reads it.`,
    why: "You got this because you just made a Quicklee account.",
  });
  const text = [`${f ? `Hi ${f},` : "Hi,"}`, "", "Your Quicklee workspace is ready. Four small steps to get going:", "",
    ...TOUR.map((s, i) => `${i + 1}. ${s.title}: ${s.text}\n   ${s.href}`), "", `Open your workspace: ${SITE}`, "",
    `Stuck anywhere? Ask Lee inside your workspace, or write to us: ${SITE}/contact`, "", "Lee, your assistant at Quicklee"].join("\n");
  return { subject, html, text };
}

export function thanksMail(t: { name: string; plan: string; cycle: "monthly" | "yearly"; amount: string; ends: string | null; receipt: string | null; test: boolean }) {
  const f = firstName(t.name);
  const until = t.ends ? new Date(t.ends).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : null;
  const subject = `${t.test ? "[Test] " : ""}Thank you for choosing Quicklee ${t.plan}`;
  const rows: [string, string][] = [["Plan", `${t.plan} (${t.cycle})`], ["Paid", t.amount], ...(until ? [["Active until", until] as [string, string]] : [])];
  const html = mailPage({
    title: subject, preheader: `Your ${t.plan} plan is active. Thank you for backing Quicklee.`,
    hero: "thanks", heroAlt: "Your plan is active",
    eyebrow: t.test ? "Test payment" : "Payment received", heading: [f ? `Thank you, ` : "Thank you for ", f ? f : "choosing us", ""],
    intro: `Your <strong style="color:#0B1A12;">${esc(t.plan)}</strong> plan is active and everything in it is unlocked. You\u2019re helping a small team build something good, and we don\u2019t take that lightly.`,
    body: details(rows) + button(SITE, "Open my workspace") +
      (t.receipt ? `<p style="margin:-8px 0 24px;text-align:center;font-size:14px;"><a href="${esc(t.receipt)}" style="color:#0E9F6E;font-weight:700;text-decoration:none;">View your receipt &rarr;</a></p>` : ""),
    note: `Your plan is always in Settings \u2192 Plan &amp; billing. Questions about a payment? <a href="${SITE}/contact" style="color:#0E9F6E;font-weight:700;text-decoration:none;">Write to us</a>.`,
    why: "You got this because you paid for a Quicklee plan.",
  });
  const text = [`${f ? `Thank you, ${f}!` : "Thank you!"}`, "", `Your Quicklee ${t.plan} plan (${t.cycle}) is active.`, `Paid: ${t.amount}`,
    ...(until ? [`Active until: ${until}`] : []), ...(t.receipt ? [`Receipt: ${t.receipt}`] : []), "", `Open your workspace: ${SITE}`, "",
    `Questions about a payment? Write to us: ${SITE}/contact`, "", "Lee, your assistant at Quicklee"].join("\n");
  return { subject, html, text };
}
