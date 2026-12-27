// The steps Lee shows while he works on a question ("Looking at your clients", "Checking unpaid
// invoices"…). Each one names a part of the snapshot the panel really sends with the question
// (src/data/lee-snapshot.ts), picked by the words in the question, so the list stays true.
import type { Audience } from "@/data/assistant";

type Topic = { test: RegExp; studio: string; client: string };

const TOPICS: Topic[] = [
  {
    test: /\b(invoice|unpaid|overdue|owe|due|pay|paid|payment|money|revenue|earn|income|cash|amount|₹|rs)\w*/i,
    studio: "Checking invoices and payments",
    client: "Checking what's due",
  },
  {
    test: /\b(client|customer|contact|email|phone)\w*/i,
    studio: "Looking at your clients",
    client: "Looking at your details",
  },
  {
    test: /\b(project|deadline|progress|stage|milestone|deliver|status)\w*/i,
    studio: "Going through your projects",
    client: "Going through your project",
  },
  {
    test: /\b(meeting|call|meet|zoom|schedule|book|calendar|tomorrow|today|week)\w*/i,
    studio: "Checking your calendar",
    client: "Checking your meetings",
  },
  {
    test: /\b(lead|enquir|prospect|pipeline|deal|follow)\w*/i,
    studio: "Reviewing open leads",
    client: "Reading the studio's updates",
  },
  {
    test: /\b(doc|proposal|contract|nda|quote|brief|receipt|paper)\w*/i,
    studio: "Opening your documents",
    client: "Opening your documents",
  },
  {
    test: /\b(goal|target|month|numbers|summary|overview|how am i|how are we)\w*/i,
    studio: "Adding up this month's numbers",
    client: "Reading the studio's updates",
  },
  {
    test: /\b(chat|message|unread|repl)\w*/i,
    studio: "Counting unread chats",
    client: "Reading the studio's updates",
  },
];

/** Steps for one question, first to last. The last one stays open until the answer arrives. */
export function leeSteps(question: string, who: Audience): string[] {
  const picked: string[] = [];
  for (const topic of TOPICS) {
    const label = who === "client" ? topic.client : topic.studio;
    if (topic.test.test(question) && !picked.includes(label))
      picked.push(label);
    if (picked.length === 3) break;
  }
  if (!picked.length)
    picked.push(
      who === "client"
        ? "Looking over your project"
        : "Looking over your workspace",
    );
  return ["Reading your question", ...picked, "Writing the answer"];
}
