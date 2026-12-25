// The AI assistant in the quick dock (QuickDock → AssistantPanel).
// Front end only: replies are matched by keyword and built from the portal's own data
// (WorkspaceData + the projects store), so they are empty-safe and work the same in /demo.
import type { LeeMood } from "@/components/brand/Brand";
import type { LeeAction } from "@/lib/lee-actions";
import type { LaterDraft } from "@/lib/lee-later";
import type { Project } from "./home";
import type { ClientProfile } from "./clients";
import type { Meeting } from "./meetings";
import type { WorkspaceData } from "./workspace";

export type Audience = "freelancer" | "client";
/** `cta` is the card's button; a card without one is just information. `copy` makes the button copy `body` (Lee's drafts). */
export type AiCard = { kind: "invoice" | "draft" | "project" | "file"; title: string; meta: string; cta?: string; body?: string; copy?: boolean };
/** `mood` is how Lee looks once the answer lands (BRAND.md: the mascot always means something). Default "done". */
/** `action` is something Lee prepared for you to confirm (src/lib/lee-actions.ts); only real AI answers carry one. */
export type AiReply = { tag: string; text: string; steps?: string[]; card?: AiCard; prompts?: string[]; mood?: LeeMood; action?: LeeAction; /** Two or three actions confirmed together, in the order they run (step 3). */ plan?: LeeAction[]; /** Something to do on a later date (step 4), saved once confirmed. */ later?: LaterDraft; /** A due job this card comes from: confirming or cancelling the card closes it. */ job?: string; /** Offers the plans under the answer. */ plans?: boolean; /** Real AI answers only: which model and mode answered (for 👍/👎). */ source?: { model: string; mode: "quick" | "deep" } };

/** The rotating status line while Lee works. */
export const leeVerbs = ["Scurrying", "Fetching", "Darting through invoices", "Grabbing it", "Bounding"];

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** What Lee knows about: the signed-in person, the portal data and the projects they can see. */
/** `clients` and `meetings` (freelancer only) let Lee name a client exactly and avoid clashes when he proposes an action. */
export interface AiContext { name: string; data: WorkspaceData; projects: Project[]; clients?: ClientProfile[]; meetings?: Meeting[]; /** Email, phone, notes and more for each client: only for people who may open Clients. */ clientDetails?: boolean }

const freelancerPrompts = ["Who owes me money?", "Draft a follow-up", "Plan my day", "How's this month?"];
const clientPrompts = ["When will my project be done?", "What do I owe right now?", "How many revisions are left?", "Summarise the contract"];

export function aiPrompts(who: Audience, data: WorkspaceData): string[] {
  if (who === "freelancer") return freelancerPrompts;
  return data.client.ai.suggestions.length ? data.client.ai.suggestions : clientPrompts;
}

export function aiGreeting(who: Audience, name: string): string {
  const hi = name ? `Hi ${name.split(" ")[0]}, I'm Lee.` : "Hi, I'm Lee.";
  return who === "client" ? `${hi} Ask me about your project.` : `${hi} What should we chase down?`;
}

/** Words the thread underlines in your messages (clients, invoices, projects). */
export function aiEntities(data: WorkspaceData): string[] {
  return ["invoice", "invoices", "money", "follow-up", "day", "month", "project", "revisions", "contract", "owe", ...data.money.requests.map((r) => r.client.split(" ", 1).join(""))];
}

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

function freelancerReply(q: string, { data, projects }: AiContext): AiReply {
  const { requests } = data.money;
  const open = requests.reduce((s, r) => s + r.amount, 0);
  const late = requests.find((r) => r.status === "overdue") ?? requests[0];
  if (has(q, "owe", "money", "unpaid", "overdue", "invoice", "pending")) {
    if (!late) return { tag: "Money", mood: "celebrate", text: "Nobody owes you money right now. Nice." };
    return {
      tag: "Money",
      text: `**${inr(open)}** is waiting across ${requests.length} invoice${requests.length === 1 ? "" : "s"}. ${late.status === "overdue" ? `==${late.client} is late on ${late.invoice}==` : `${late.client} is next on ${late.invoice}`}, so chase that one first.${requests.length > 1 ? `\n\n| Client | Invoice | Amount | Due |\n|---|---|---|---|\n${[...requests].sort((a, b) => Number(b.status === "overdue") - Number(a.status === "overdue")).slice(0, 6).map((r) => `| ${r.client} | ${r.invoice} | ${inr(r.amount)} | ${r.status === "overdue" ? "Overdue" : r.due} |`).join("\n")}` : ""}`,
      card: { kind: "invoice", title: `${late.invoice} · ${late.client}`, meta: `${inr(late.amount)} · ${late.status === "overdue" ? "was due" : "due"} ${late.due}`, cta: "Send reminder" },
    };
  }
  if (has(q, "follow", "draft", "remind", "email", "write")) {
    const lead = data.leads.find((l) => l.stage !== "won" && l.stage !== "lost");
    if (!lead) return { tag: "Draft", text: "There's no open lead to follow up with yet. Add one in Leads and I'll draft the nudge." };
    const first = lead.name.split(" ")[0];
    const body = `Hi ${first}, hope your week's going well. Just checking in on the ${lead.need.toLowerCase()} we talked about. Happy to walk you through it on a quick call this week.`;
    return {
      tag: "Draft",
      text: `Here's a friendly nudge for ${first} about ${lead.need.toLowerCase()}. Edit it or send it as is.`,
      card: { kind: "draft", title: `Follow-up to ${first}`, meta: `Email · ${body.split(/\s+/).length} words`, cta: "Open draft", body },
    };
  }
  if (has(q, "plan", "day", "today", "focus", "first")) {
    const steps = [
      ...(late ? [`Chase ${late.invoice} with ${late.client}`] : []),
      ...data.home.actions.map((a) => a.title),
      ...[...projects].sort((a, b) => b.progress - a.progress).slice(0, 1).map((p) => `Push ${p.name} forward, due ${p.due}`),
    ].slice(0, 4);
    if (!steps.length) return { tag: "Plan", mood: "hello", text: "Your day is clear. A good time to reach out to a new lead or tidy up a proposal." };
    return { tag: "Plan", mood: "dash", text: `${steps.length === 1 ? "One thing" : `${steps.length} things`} today, most urgent first:`, steps };
  }
  if (has(q, "month", "goal", "revenue", "earn", "collected", "how")) {
    const { goal } = data.home;
    if (!goal.target) return { tag: "Insights", text: `You've collected ${inr(goal.collected)} so far. Set a monthly goal and I'll track how close you are.` };
    const pct = Math.round((goal.collected / goal.target) * 100);
    const big = [...requests].sort((a, b) => b.amount - a.amount)[0];
    return {
      tag: "Insights",
      mood: "celebrate",
      text: `You've collected ${inr(goal.collected)} of your ${inr(goal.target)} goal (${pct}%).${big ? ` ${big.client}'s ${big.invoice} (${inr(big.amount)}, due ${big.due}) would get you closer.` : ""}`,
      ...(big ? { card: { kind: "invoice" as const, title: `${big.invoice} · ${big.client}`, meta: `${inr(big.amount)} · due ${big.due}`, cta: "Open invoice" } } : {}),
    };
  }
  if (has(q, "project", "deadline", "due", "launch", "revision")) {
    const p = [...projects].sort((a, b) => b.progress - a.progress)[0];
    if (!p) return { tag: "Projects", text: "You don't have any projects yet. Start one from + New." };
    const left = Math.max(0, p.revisionsIncluded - p.revisionsUsed);
    return {
      tag: "Projects",
      text: `${p.name} for ${p.client} is next to ship: ${p.progress}% done and due ${p.due}. ${left} revision${left === 1 ? "" : "s"} left in the plan.`,
      card: { kind: "project", title: p.name, meta: `${p.stage} · ${p.progress}% · due ${p.due}`, cta: "Open project" },
    };
  }
  return { tag: "Lee", mood: "hello", text: "I can help with invoices, clients, projects and your day. Try one of these:", prompts: freelancerPrompts };
}

function clientReply(q: string, { data }: AiContext): AiReply {
  const { user, project, amountDue, ai } = data.client;
  const studio = user.freelancer || "your studio";
  const answer = (key: string, fallback: string) => ai.answers[key] ?? fallback;
  if (has(q, "owe", "pay", "invoice", "due", "money")) {
    if (!amountDue) return { tag: "Payments", text: "You don't owe anything right now." };
    return {
      tag: "Payments",
      text: answer("What do I owe right now?", `You have one open invoice: ${amountDue.invoice} for ${inr(amountDue.amount)}, due on ${amountDue.due}.`),
      card: { kind: "invoice", title: `${amountDue.invoice} · ${studio}`, meta: `${inr(amountDue.amount)} · due ${amountDue.due}`, cta: "Pay now" },
    };
  }
  if (has(q, "done", "when", "launch", "finish", "progress")) {
    if (!project) return { tag: "Project", text: `${studio} hasn't shared a project with you yet.` };
    return {
      tag: "Project",
      text: answer("When will my project be done?", `Your ${project.name} is ${project.progress}% done. Launch is planned for ${project.due}.`),
      card: { kind: "project", title: project.name, meta: `${project.progress}% · launch ${project.due}`, cta: "Open project" },
    };
  }
  if (has(q, "revision", "change")) {
    if (!project) return { tag: "Revisions", text: "Revisions show up once your project starts." };
    const left = Math.max(0, project.revisionsIncluded - project.revisionsUsed);
    return { tag: "Revisions", text: answer("How many revisions are left?", `You've used ${project.revisionsUsed} of ${project.revisionsIncluded} included revisions, so ${left} ${left === 1 ? "is" : "are"} left.`) };
  }
  if (has(q, "contract", "summar", "scope")) {
    const contract = data.clientDocs.find((d) => d.kind === "contract");
    if (!contract) return { tag: "Documents", text: "There's no contract in your documents yet." };
    return { tag: "Documents", text: answer("Summarise the contract", contract.summary), card: { kind: "file", title: contract.name, meta: `PDF · ${contract.status === "waiting" ? "waiting for you" : contract.status}`, cta: "Open" } };
  }
  return { tag: "Lee", mood: "oops", text: `I couldn't find that in your project yet. I'll check with ${studio} and get back to you. Meanwhile, try one of these:`, prompts: aiPrompts("client", data) };
}

type Topic = "money" | "draft" | "plan" | "month" | "project" | "revisions" | "contract" | "other";
const tagTopic: Record<string, Topic> = { money: "money", payments: "money", draft: "draft", plan: "plan", insights: "month", projects: "project", project: "project", revisions: "revisions", documents: "contract" };
function topicOf(question: string, tag: string): Topic {
  const byTag = tagTopic[tag.trim().toLowerCase()];
  if (byTag) return byTag;
  const q = question.toLowerCase();
  if (has(q, "owe", "money", "unpaid", "overdue", "invoice", "pay")) return "money";
  if (has(q, "follow", "draft", "remind", "email", "write")) return "draft";
  if (has(q, "plan", "day", "today", "focus")) return "plan";
  if (has(q, "month", "goal", "revenue", "earn", "collected")) return "month";
  if (has(q, "revision", "change")) return "revisions";
  if (has(q, "contract", "summar", "scope")) return "contract";
  if (has(q, "project", "deadline", "due", "launch", "done", "progress")) return "project";
  return "other";
}

/** What usually comes next after each topic, most likely first. Each one is a question Lee can answer. */
const nextFor: Record<Audience, Record<Topic, string[]>> = {
  freelancer: {
    money: ["Draft a follow-up", "How's this month?", "Plan my day", "Which projects are due soon?"],
    draft: ["Who owes me money?", "Plan my day", "Which projects are due soon?"],
    plan: ["Who owes me money?", "Which projects are due soon?", "How's this month?"],
    month: ["Who owes me money?", "Plan my day", "Draft a follow-up"],
    project: ["Plan my day", "Who owes me money?", "How's this month?"],
    revisions: ["Which projects are due soon?", "Plan my day", "Who owes me money?"],
    contract: ["Who owes me money?", "Plan my day", "Which projects are due soon?"],
    other: freelancerPrompts,
  },
  client: {
    money: ["When will my project be done?", "How many revisions are left?", "Summarise the contract"],
    draft: clientPrompts,
    plan: clientPrompts,
    month: clientPrompts,
    project: ["How many revisions are left?", "What do I owe right now?", "Summarise the contract"],
    revisions: ["When will my project be done?", "Summarise the contract", "What do I owe right now?"],
    contract: ["What do I owe right now?", "When will my project be done?", "How many revisions are left?"],
    other: clientPrompts,
  },
};

/**
 * Up to three quick questions under Lee's latest answer: his own suggestions when he gave some,
 * otherwise what usually follows this topic. Questions already asked in the thread are left out.
 */
export function followUps(question: string, reply: AiReply, who: Audience, asked: string[]): string[] {
  const seen = new Set(asked.map((q) => q.trim().toLowerCase()));
  const fresh = (list: string[]) => list.filter((q) => q.trim() && !seen.has(q.trim().toLowerCase()));
  const own = fresh(reply.prompts ?? []);
  const pool = own.length >= 2 ? own : [...own, ...fresh(nextFor[who][topicOf(question, reply.tag)])];
  return [...new Set(pool)].slice(0, 3);
}

export function aiReply(question: string, who: Audience, ctx: AiContext): AiReply {
  const q = question.trim().toLowerCase();
  if (/^(hi|hey|hello)(\s+lee)?[!.?\s]*$/.test(q)) {
    return { tag: "Lee", mood: "hello", text: aiGreeting(who, ctx.name), prompts: aiPrompts(who, ctx.data) };
  }
  return who === "client" ? clientReply(q, ctx) : freelancerReply(q, ctx);
}
