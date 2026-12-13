// Marketing → Resources: ready-to-send messages. The starters ship with the app (every workspace
// sees them); the studio's own templates are saved in the marketing record.
export const templateKinds = ["Cold outreach", "Welcome", "Follow-up", "Payment", "Reviews"] as const;
export type TemplateKind = (typeof templateKinds)[number];

/** `subject` is "" for messages that aren't email (WhatsApp, DMs). Blanks are written [Like_This]. */
export interface Template { id: string; kind: TemplateKind; title: string; subject: string; body: string }

const t = (id: string, kind: TemplateKind, title: string, subject: string, ...lines: string[]): Template =>
  ({ id: `starter-${id}`, kind, title, subject, body: lines.join("\n\n") });

export const starterTemplates: Template[] = [
  t("agency", "Cold outreach", "Partner with another agency", "Help Your Clients Convert Better (Without Extra Work)",
    "Hi [First Name],",
    "I recently checked out [Agency Name], really impressed by your work.",
    "Noticed you're not offering high-converting websites yet. That might be a missed opportunity.",
    "At [my_company], we partner with agencies like yours by white-labeling custom websites that are:",
    "- Lightning fast\n- Built to convert\n- Seamlessly integrated into your workflow",
    "You focus on strategy and client relationships, we handle the build behind the scenes.",
    "If you're open to seeing how this could work for your team, just reply this week.",
    "Case studies: [your_casestudy_link]",
    "Best,", "[my_name]", "Founder, [my_company]"),
  t("b2b", "Cold outreach", "B2B website pitch", "[First_Name], I will convince you to hire me in the next 43 seconds",
    "Hey [First_Name],",
    "90% of visitors leave a slow website in under 3 seconds. We checked [Their_Company_Name]’s site, and it has a few issues that could be hurting conversions.",
    "Stronger web copy and better website design could help drive more conversions for [Their_Company_Name].",
    "We recently helped [Client_Name] increase conversions by [XX]% just by fixing these issues.",
    "You can check them out here: [Client_Case_Study_Link]",
    "Want me to send a quick audit showing exactly what’s holding your site back? Just reply “yes”, and I’ll send it over.",
    "You can also learn more about us here: [Your_Company_Website]",
    "Cheers,", "[Your_Name]", "Founder at [Your_Company_Name]"),
  t("welcome", "Welcome", "New client welcome", "Welcome to [my_company]",
    "Hi [First Name],",
    "Great to have you on board. Here is how we'll work on [Project Name]:",
    "- Kickoff call: [Kickoff Date]\n- First delivery: [First Delivery Date]\n- Updates from us every [Update Day]",
    "To get started, please send over your logo, any brand guidelines and the logins we'll need.",
    "Reply here any time you have a question.",
    "Best,", "[my_name]"),
  t("welcome-short", "Welcome", "Short welcome (WhatsApp)", "",
    "Hi [First Name], [my_name] from [my_company] here. Excited to start on [Project Name]! I'll share the plan and the first steps by [Date]. Message me here any time."),
  t("no-reply", "Follow-up", "No reply yet", "Re: [Original Subject]",
    "Hi [First Name],",
    "Just bringing this back to the top of your inbox. Is this something you'd like to look at this month?",
    "If the timing is wrong, tell me and I'll check in later.",
    "Best,", "[my_name]"),
  t("after-proposal", "Follow-up", "After sending a proposal", "Any questions on the proposal?",
    "Hi [First Name],",
    "I sent the proposal for [Project Name] on [Date]. Is there anything you'd like me to change or explain?",
    "I can hold the start date of [Start Date] if we confirm by [Confirm By].",
    "Best,", "[my_name]"),
  t("after-call", "Follow-up", "After a call", "Notes from our call",
    "Hi [First Name],",
    "Thanks for your time today. Here is what we agreed:",
    "- [Point 1]\n- [Point 2]\n- [Point 3]",
    "Next step: [Next Step] by [Date].",
    "Best,", "[my_name]"),
  t("payment-due", "Payment", "Friendly payment reminder", "Invoice [Invoice Number] is due",
    "Hi [First Name],",
    "A quick reminder that invoice [Invoice Number] for ₹[Amount] is due on [Due Date].",
    "If you've already paid it, thank you, and please ignore this.",
    "Best,", "[my_name]"),
  t("review", "Reviews", "Ask for a review", "A quick favour",
    "Hi [First Name],",
    "It was great working with you on [Project Name]. Would you write two or three lines about how it went? It helps [my_company] a lot.",
    "Thank you!", "[my_name]"),
];

const blank = /(\[[^[\]\n]{1,60}\])/;
/** "[First Name]" and "[first_name]" are the same blank. */
export const blankKey = (token: string) => token.slice(1, -1).toLowerCase().replace(/[\s_]+/g, "");
/** The text in order, blanks at the odd positions. */
export const splitBlanks = (text: string) => text.split(new RegExp(blank, "g"));
/** Every blank once, in the order it first appears. */
export function blanksIn(text: string): { key: string; label: string }[] {
  const found = new Map<string, string>();
  splitBlanks(text).forEach((part, i) => {
    if (i % 2 && !found.has(blankKey(part))) found.set(blankKey(part), part.slice(1, -1).replace(/_/g, " "));
  });
  return [...found].map(([key, label]) => ({ key, label }));
}
/** Blanks with a value are replaced; the rest stay as written, so nothing goes missing unnoticed. */
export const fillBlanks = (text: string, values: Record<string, string>) =>
  splitBlanks(text).map((part, i) => (i % 2 && values[blankKey(part)]?.trim()) || part).join("");
/** What the app already knows: the sender and the studio. */
export function knownBlanks(name: string, company: string): Record<string, string> {
  return { myname: name, yourname: name, mycompany: company, yourcompany: company, yourcompanyname: company };
}
