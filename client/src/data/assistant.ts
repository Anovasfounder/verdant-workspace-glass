// Sample answers for the AI assistant in the quick dock (QuickDock → AssistantPanel).
// Front end only: replies are matched by keyword from the same sample data the pages show.
import { aiAnswers, aiSuggestions, amountDue, clientUser, currentProject } from "./client";
import { freelancer, goal, projects } from "./home";
import { requests } from "./money";
import type { LeeMood } from "@/components/brand/Brand";

export type Audience = "freelancer" | "client";
export type AiModel = { id: string; label: string; hint: string };
export type AiCard = { kind: "invoice" | "draft" | "project" | "file"; title: string; meta: string; cta: string; body?: string };
/** `mood` is how Lee looks once the answer lands (BRAND.md: the mascot always means something). Default "done". */
export type AiReply = { tag: string; text: string; steps?: string[]; card?: AiCard; prompts?: string[]; mood?: LeeMood };

export const aiModels: [AiModel, ...AiModel[]] = [
  { id: "quick", label: "Lee Quick", hint: "Fast answers from your records" },
  { id: "deep", label: "Lee Deep", hint: "Reads every file and thread" },
];

/**
 * Lee's status line while he works, one verb at a time (like a terminal spinner).
 * Squirrel things: he forages through your records and stashes what he finds.
 */
export const leeVerbs: Record<"quick" | "deep", string[]> = {
  quick: ["Scurrying", "Fetching", "Darting through invoices", "Grabbing it", "Bounding"],
  deep: ["Foraging", "Digging through files", "Sniffing out threads", "Cracking it open", "Stashing notes", "Burrowing", "Counting acorns"],
};

/** One tip under the empty state, picked per session. */
export const leeTips: Record<Audience, string[]> = {
  freelancer: [
    "Ask “who owes me money?” to see the latest invoice first.",
    "Switch to Lee Deep in the menu above for slower, more thorough answers.",
    "“Plan my day” puts the urgent things first.",
    "Leave Lee alone for a minute and he naps. Ask anything to wake him.",
  ],
  client: [
    "Ask “when will my project be done?” for the launch date.",
    "“Summarise the contract” gives you the key points in plain words.",
    "Leave Lee alone for a minute and he naps. Ask anything to wake him.",
  ],
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const aiPrompts: Record<Audience, string[]> = {
  freelancer: ["Who owes me money?", "Draft a follow-up", "Plan my day", "How's this month?"],
  client: aiSuggestions,
};

export const aiGreeting: Record<Audience, string> = {
  freelancer: `Hi ${freelancer.name}, I'm Lee. What should we chase down?`,
  client: `Hi ${clientUser.name}, I'm Lee. Ask me about your project.`,
};

/** Words the thread underlines in your messages (clients, invoices, projects). */
export const aiEntities = ["invoice", "invoices", "money", "follow-up", "day", "month", "project", "revisions", "contract", "owe", ...requests.map((r) => r.client.split(" ", 1).join(""))];

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

function freelancerReply(q: string): AiReply {
  const open = requests.reduce((s, r) => s + r.amount, 0);
  const late = requests.find((r) => r.status === "overdue")!;
  if (has(q, "owe", "money", "unpaid", "overdue", "invoice", "pending")) {
    return {
      tag: "Money",
      text: `${inr(open)} is waiting across ${requests.length} invoices. ${late.client} is late on ${late.invoice}, so chase that one first.`,
      card: { kind: "invoice", title: `${late.invoice} · ${late.client}`, meta: `${inr(late.amount)} · was due ${late.due}`, cta: "Send reminder" },
    };
  }
  if (has(q, "follow", "draft", "remind", "email", "write")) {
    return {
      tag: "Draft",
      text: "Here's a friendly nudge for Ravi about the website project. Edit it or send it as is.",
      card: { kind: "draft", title: "Follow-up to Ravi", meta: "Email · 52 words", cta: "Open draft", body: "Hi Ravi, hope your week's going well. Just checking in on the website proposal I shared. Happy to walk you through it on a quick call this week." },
    };
  }
  if (has(q, "plan", "day", "today", "focus", "first")) {
    return {
      tag: "Plan",
      mood: "dash",
      text: "Four things today, most urgent first:",
      steps: [`Chase ${late.invoice} with ${late.client}`, "Review 2 revision requests on Online store", "Follow up with Ravi", `Launch prep for ${projects[1]!.name}, due ${projects[1]!.due}`],
    };
  }
  if (has(q, "month", "goal", "revenue", "earn", "collected", "how")) {
    const pct = Math.round((goal.collected / goal.target) * 100);
    const big = [...requests].sort((a, b) => b.amount - a.amount)[0]!;
    return {
      tag: "Insights",
      mood: "celebrate",
      text: `You've collected ${inr(goal.collected)} of your ${inr(goal.target)} goal (${pct}%). ${big.client}'s ${big.invoice} (${inr(big.amount)}, due ${big.due}) alone would take you past it.`,
      card: { kind: "invoice", title: `${big.invoice} · ${big.client}`, meta: `${inr(big.amount)} · due ${big.due}`, cta: "Open invoice" },
    };
  }
  if (has(q, "project", "deadline", "due", "launch", "revision")) {
    const p = [...projects].sort((a, b) => b.progress - a.progress)[0]!;
    return {
      tag: "Projects",
      text: `${p.name} for ${p.client} is next to ship: ${p.progress}% done and due ${p.due}. ${p.revisionsIncluded - p.revisionsUsed} revision left in the plan.`,
      card: { kind: "project", title: p.name, meta: `${p.stage} · ${p.progress}% · due ${p.due}`, cta: "Open project" },
    };
  }
  return { tag: "Lee", mood: "hello", text: "I can help with invoices, clients, projects and your day. Try one of these:", prompts: aiPrompts.freelancer };
}

function clientReply(q: string): AiReply {
  if (has(q, "owe", "pay", "invoice", "due", "money")) {
    return {
      tag: "Payments",
      text: aiAnswers["What do I owe right now?"],
      card: { kind: "invoice", title: `${amountDue.invoice} · ${clientUser.freelancer}`, meta: `${inr(amountDue.amount)} · due ${amountDue.due}`, cta: "Pay now" },
    };
  }
  if (has(q, "done", "when", "launch", "finish", "progress")) {
    return {
      tag: "Project",
      text: aiAnswers["When will my project be done?"],
      card: { kind: "project", title: currentProject.name, meta: `${currentProject.progress}% · launch ${currentProject.due}`, cta: "Open project" },
    };
  }
  if (has(q, "revision", "change")) return { tag: "Revisions", text: aiAnswers["How many revisions are left?"] };
  if (has(q, "contract", "summar", "scope")) {
    return { tag: "Documents", text: aiAnswers["Summarise the contract"], card: { kind: "file", title: "Contract v2", meta: "PDF · signed", cta: "Open" } };
  }
  return { tag: "Lee", mood: "oops", text: `I couldn't find that in your project yet. I'll check with ${clientUser.freelancer} and get back to you. Meanwhile, try one of these:`, prompts: aiPrompts.client };
}

export function aiReply(question: string, who: Audience): AiReply {
  const q = question.toLowerCase();
  return who === "client" ? clientReply(q) : freelancerReply(q);
}
