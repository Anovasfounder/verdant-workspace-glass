import { pipelineValue } from "./leads";
import { contentStages, stageOf, type PlannedPost } from "./marketing";
import { effectiveStatus, splitMeetings, type Meeting } from "./meetings";
import { overdueDays, totalOf, type Pipeline } from "./pipeline";
import { projectProgress } from "./project-stages";
import type { ProjectFull } from "./projects";
import type { ClientProfile } from "./clients";
import type { SectionId } from "./team";

export const modules = {
  money: "Money",
  leads: "Leads",
  projects: "Projects",
  documents: "Documents",
  clients: "Clients",
  meetings: "Meetings",
  marketing: "Marketing",
};
export type Module = keyof typeof modules;
export type Command = Module | "business" | "attention";

export function availableModules(can: (key: SectionId) => boolean) {
  return (Object.keys(modules) as Module[]).filter((key) =>
    can(key === "meetings" ? "clients" : key),
  );
}

export interface DeepInput {
  pipeline: Pipeline;
  projects: ProjectFull[];
  clients: ClientProfile[];
  meetings: Meeting[];
  posts: PlannedPost[];
}
export interface Finding {
  module: Module;
  records: number;
  label: string;
  value: string;
  detail: string;
  breakdown: [string, number][];
  collections?: {
    received: number;
    outstanding: number;
    overdue: number;
    claims: number;
  };
  chart?: {
    title: string;
    unit: "amount" | "percent" | "count" | "minutes";
    rows: [string, number][];
  };
  action?: string | undefined;
  pattern?: string | undefined;
}
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const count = (n: number, noun: string) =>
  n + " " + noun + (n === 1 ? "" : "s");

// Exact one-dimensional k-means for k=2. A sorted split maximising between-group
// variance minimises squared error. Fit afresh on this scope only, with no saved weights.
export function fitBands(values: number[]) {
  const xs = values
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const total = sum(xs);
  if (xs.length < 5 || xs[0] === xs.at(-1)) return null;
  let low = 0,
    best = -1,
    split = 0;
  for (let i = 1; i < xs.length; i++) {
    low += xs[i - 1]!;
    if (xs[i - 1] === xs[i]) continue;
    const rest = xs.length - i;
    const score = i * rest * (low / i - (total - low) / rest) ** 2;
    if (score > best) {
      best = score;
      split = i;
    }
  }
  const upper = xs.slice(split);
  return {
    size: upper.length,
    min: upper[0]!,
    share: Math.round((100 * sum(upper)) / total),
    samples: xs.length,
  };
}

function concentration(xs: number[], noun: string, metric: string) {
  const band = fitBands(xs);
  if (!band) return;
  return `${count(band.size, noun)} at ${money(band.min)} or more ${band.size === 1 ? "accounts" : "account"} for ${band.share}% of ${metric}.`;
}

// Limit the labels retained in a snapshot. All aggregate totals use the entire scope.
function top(rows: [string, number][]) {
  return rows.sort((a, b) => b[1] - a[1]).slice(0, 6);
}

function analyse(module: Module, data: DeepInput, now: Date): Finding {
  switch (module) {
    case "money": {
      const { docs, payments } = data.pipeline;
      const open = docs.filter(
        (d) =>
          d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed"),
      );
      const late = open
        .filter((d) => !d.claim && overdueDays(d, now.toISOString()) > 0)
        .sort((a, b) => totalOf(b) - totalOf(a));
      const claims = open.filter((d) => d.claim);
      const due = sum(open.map(totalOf));
      const overdue = sum(late.map(totalOf));
      const pending = sum(claims.map(totalOf));
      const amounts = payments.map((p) => p.amount);
      const paid = sum(amounts);
      const first = late[0];
      const byClient = new Map<string, number>();
      for (const p of payments)
        byClient.set(p.client, (byClient.get(p.client) ?? 0) + p.amount);
      return {
        module,
        records: payments.length + open.length,
        collections: {
          received: paid,
          outstanding: due,
          overdue,
          claims: pending,
        },
        label: "Collected",
        value: money(paid),
        detail: `${count(open.length, "open invoice")} · ${money(due)} outstanding`,
        breakdown: [
          ["Received", paid],
          ["Open", due - overdue - pending],
          ["Overdue", overdue],
          ["To verify", pending],
        ],
        chart: {
          title: open.length
            ? "Largest open invoices"
            : "Collections by client",
          unit: "amount",
          rows: open.length
            ? top(open.map((d) => [d.client + " · " + d.number, totalOf(d)]))
            : top([...byClient]),
        },
        action: claims[0]
          ? `Verify the payment claim on ${claims[0].number} from ${claims[0].client}.`
          : first &&
            `${first.client} · ${first.number}\n${money(totalOf(first))} overdue by ${count(overdueDays(first, now.toISOString()), "day")}`,
        pattern: concentration(amounts, "payment", "collections"),
      };
    }
    case "leads": {
      const { leads } = data.pipeline;
      const open = leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
      const won = leads.filter((l) => l.stage === "won").length;
      const hot = open
        .filter((l) => l.quality === "hot")
        .sort((a, b) => b.value - a.value)[0];
      return {
        module,
        records: leads.length,
        label: "Open pipeline",
        value: money(pipelineValue(leads)),
        detail: `${count(open.length, "open lead")} · ${won} won · ${leads.length - open.length - won} lost`,
        breakdown: ["new", "contacted", "proposal", "won", "lost"].map(
          (stage) => [stage, leads.filter((l) => l.stage === stage).length],
        ),
        chart: {
          title: "Largest open leads",
          unit: "amount",
          rows: top(open.map((l) => [l.company || l.name, l.value])),
        },
        action:
          hot &&
          `${hot.company || hot.name} · ${money(hot.value)}\n${hot.next || "Follow up on this lead"}`,
        pattern: concentration(
          open.map((l) => l.value),
          "open lead",
          "pipeline value",
        ),
      };
    }
    case "projects": {
      const projects = data.projects.filter((p) => !p.archived);
      const open = projects.filter((p) => p.status !== "completed");
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
      const late = open
        .filter((p) => p.dueDate && p.dueDate < today)
        .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))[0];
      const blocked = open.find((p) => p.status === "on-hold");
      const review = open.find((p) => p.status === "review");
      const progress = open.map(projectProgress);
      const band = fitBands(progress);
      return {
        module,
        records: projects.length,
        label: "Open projects",
        value: String(open.length),
        detail: `${projects.length - open.length} completed${open.length ? " · " + Math.round(sum(progress) / open.length) + "% average progress on open work" : ""}`,
        breakdown: ["planning", "active", "review", "on-hold", "completed"].map(
          (status) => [
            status,
            projects.filter((p) => p.status === status).length,
          ],
        ),
        chart: {
          title: "Open project progress",
          unit: "percent",
          rows: top(open.map((p) => [p.name, projectProgress(p)])),
        },
        action: late
          ? `${late.name} · ${late.client}\nDue ${late.dueDate}`
          : blocked
            ? `${blocked.name} · On hold`
            : review && `${review.name} · ${review.client}\nReady for review`,
        pattern:
          band && band.size
            ? `Of ${band.samples} open projects with progress, ${band.size} fall in the leading group at ${band.min}% or above.`
            : undefined,
      };
    }
    case "documents": {
      const docs = data.pipeline.docs.filter((d) => d.stage !== "void");
      const waiting = docs.filter(
        (d) => d.stage === "viewed" || d.stage === "sent",
      );
      const changes = docs.filter((d) => d.stage === "changes");
      const signed = docs.filter(
        (d) => d.stage === "signed" || d.stage === "paid",
      );
      const first = changes[0] ?? waiting.find((d) => d.needsSignature);
      return {
        module,
        records: docs.length,
        label: "Awaiting reply",
        value: String(waiting.length),
        detail: `${signed.length} signed or paid · ${changes.length} awaiting edits`,
        breakdown: [
          ["Waiting", waiting.length],
          ["Changes", changes.length],
          ["Final", signed.length],
          [
            "Draft / declined",
            docs.length - waiting.length - changes.length - signed.length,
          ],
        ],
        chart: {
          title: "Views on pending documents",
          unit: "count",
          rows: top(waiting.map((d) => [d.number + " · " + d.client, d.views])),
        },
        action:
          first &&
          `${first.client} · ${first.number}\n${changes.length ? "Changes requested" : "Awaiting signature"}`,
      };
    }
    case "clients": {
      const { clients } = data;
      const cities = new Map<string, number>();
      for (const c of clients) {
        const city = c.city || "Unspecified";
        cities.set(city, (cities.get(city) ?? 0) + 1);
      }
      const active = clients.filter((c) => c.status === "active").length;
      return {
        module,
        records: clients.length,
        label: "Active clients",
        value: String(active),
        detail: `${clients.length} total · ${clients.filter((c) => c.status === "active" && c.portal?.enabled).length} active with portal access`,
        chart: {
          title: "Client profiles by city",
          unit: "count",
          rows: top([...cities]),
        },
        breakdown: ["active", "lead", "past"].map((status) => [
          status,
          clients.filter((c) => c.status === status).length,
        ]),
      };
    }
    case "meetings": {
      const { meetings } = data;
      const { upcoming } = splitMeetings(meetings, now);
      const next = upcoming[0];
      const minutes = upcoming.map((m) => m.minutes);
      const band = fitBands(minutes);
      return {
        module,
        records: meetings.length,
        label: "Upcoming meetings",
        value: String(upcoming.length),
        detail: `${sum(minutes)} min booked`,
        breakdown: ["scheduled", "done", "cancelled", "no-show"].map(
          (status) => [
            status,
            meetings.filter((m) => effectiveStatus(m, now) === status).length,
          ],
        ),
        chart: {
          title: "Next meetings",
          unit: "minutes",
          rows: upcoming.slice(0, 6).map((m) => [m.title, m.minutes]),
        },
        action:
          next &&
          `${next.title}\n${next.company || next.clientName} · ${new Date(next.start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`,
        pattern: band
          ? `${count(band.size, "meeting")} of ${band.min} minutes or longer take up ${band.share}% of booked time.`
          : undefined,
      };
    }
    case "marketing": {
      const { posts } = data;
      const published = posts.filter((p) => stageOf(p) === "published");
      const unscheduled = posts.filter(
        (p) => stageOf(p) !== "published" && !p.day,
      );
      const band = fitBands(published.map((p) => p.views ?? 0));
      return {
        module,
        records: posts.length,
        label: "Posts published",
        value: String(published.length),
        detail: `${posts.length - published.length} in progress · ${unscheduled.length} unscheduled`,
        breakdown: contentStages.map((stage) => [
          stage.label,
          posts.filter((p) => stageOf(p) === stage.id).length,
        ]),
        chart: {
          title: "Views on published posts",
          unit: "count",
          rows: top(
            published
              .filter((p) => p.views != null)
              .map((p) => [p.title, p.views!]),
          ),
        },
        action:
          unscheduled[0] && `${unscheduled[0].title}\nSet a publishing date`,
        pattern: band
          ? `${count(band.size, "post")} with at least ${band.min} views drew ${band.share}% of recorded views.`
          : undefined,
      };
    }
  }
}

export function runDeep(
  command: Command,
  allowed: Module[],
  data: DeepInput,
  now: Date,
) {
  const scope = allowed.filter(
    (key) =>
      command === "business" || command === "attention" || command === key,
  );
  const findings = scope.map((key) => analyse(key, data, now));
  return { command, at: now, findings };
}
export type DeepReport = ReturnType<typeof runDeep>;
