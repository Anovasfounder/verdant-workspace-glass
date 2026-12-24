import { taskProgress, type Task } from "./clientProjects";
import type {
  ProjectStageDetails,
  ProjectStages,
  ProjectStatus,
} from "./projects";

/**
 * Stages belong to each project: the studio names them, orders them and adds or
 * removes them. Each saved stage carries its `position`, because Postgres jsonb does
 * not keep object key order. Projects saved before stages were editable have no
 * positions; they still show the old fixed list until their stages are first edited.
 */

export const MAX_STAGES = 20;
export const MAX_STAGE_NAME = 40;

/** The fixed list older projects used, kept to read their saved stages. */
const legacyStages = [
  "Discovery",
  "Design",
  "Frontend",
  "Backend",
  "Content",
  "Testing",
  "Launch",
] as const;

/** Starting points offered when creating a project. Every name can be changed later. */
export const stageTemplates: { id: string; label: string; stages: string[] }[] = [
  { id: "website", label: "Website", stages: ["Discovery", "Design", "Build", "Content", "Testing", "Launch"] },
  { id: "app", label: "App", stages: ["Discovery", "UX & UI design", "Frontend", "Backend", "Testing", "Launch"] },
  { id: "store", label: "Online store", stages: ["Discovery", "Store design", "Build", "Products & payments", "Testing", "Launch"] },
  { id: "brand", label: "Branding", stages: ["Discovery", "Moodboard", "Concepts", "Refinement", "Handover"] },
  { id: "marketing", label: "Marketing", stages: ["Strategy", "Content", "Review", "Publish", "Report"] },
  { id: "simple", label: "Simple", stages: ["Kickoff", "Work", "Review", "Delivery"] },
];

const templateForType: Record<string, string> = {
  Website: "website", "Web app": "app", "Mobile app": "app", "E-commerce": "store",
  Branding: "brand", "UI/UX design": "brand", Marketing: "marketing",
  // The suggested services (data/onboarding.ts), which become project types.
  "Web design": "website", Development: "app", "Mobile apps": "app", "UI/UX": "brand", SEO: "marketing", Content: "marketing",
};

// Studios name their own services ("Online stores", "Landing pages"), so the words decide when the name is new.
const templateWords: [RegExp, string][] = [
  [/store|shop|commerce|catalog/i, "store"],
  [/landing|website|\bsites?\b|\bweb pages?\b/i, "website"],
  [/\bapps?\b|portal|dashboard|platform|software/i, "app"],
  [/brand|logo|identity/i, "brand"],
  [/marketing|\bads?\b|social|\bseo\b|campaign/i, "marketing"],
];
const templateFor = (text: string) => templateForType[text] ?? templateWords.find(([re]) => re.test(text))?.[1];
const stagesOf = (id = "simple") => [...stageTemplates.find((t) => t.id === id)!.stages];

/** The suggested stages for a signed piece of work: what it is called says more than the service it falls under. */
export const stagesForWork = (name: string, type: string) => stagesOf(templateFor(name) ?? templateFor(type));

/** The suggested stages for a project type. */
export function stagesForType(type: string) {
  return stagesOf(templateFor(type));
}

/** Stage status words, as the studio picks them (the project-level words fit projects, not steps). */
export const stageStatusLabel: Record<ProjectStatus, string> = {
  planning: "Not started",
  active: "In progress",
  review: "In review",
  "on-hold": "On hold",
  completed: "Done",
};
export const stageStatusOrder: ProjectStatus[] = ["planning", "active", "review", "on-hold", "completed"];

interface StagedProject {
  stage: string;
  status: ProjectStatus;
  progress: number;
  stageDetails?: ProjectStages;
}

const hasStages = (s?: ProjectStages) => !!s && Object.keys(s).length > 0;
/** Stages saved by the stage editor (every stage has its place in the order). */
const isOrdered = (s?: ProjectStages) =>
  hasStages(s) && Object.values(s!).some((d) => typeof d.position === "number");

/** The project's stages, in order. */
export function stageNames(project: Pick<StagedProject, "stage" | "stageDetails">) {
  const saved = project.stageDetails ?? {};
  if (isOrdered(saved)) {
    const names = Object.keys(saved).sort(
      (a, b) => (saved[a]!.position ?? MAX_STAGES) - (saved[b]!.position ?? MAX_STAGES),
    );
    return names.includes(project.stage) ? names : [...names, project.stage];
  }
  return [...new Set([...legacyStages, ...Object.keys(saved), project.stage])];
}

export function stageDetailsFor(project: StagedProject, name: string): ProjectStageDetails {
  if (project.stageDetails && Object.hasOwn(project.stageDetails, name)) {
    return project.stageDetails[name]!;
  }
  if (!hasStages(project.stageDetails)) {
    const stages = stageNames(project);
    const index = stages.indexOf(name);
    if (project.status === "completed" || (index >= 0 && index < stages.indexOf(project.stage))) {
      return { status: "completed", progress: 100, tasks: [] };
    }
    if (name === project.stage) return { status: project.status, progress: project.progress, tasks: [] };
  }
  return { status: name === project.stage ? "active" : "planning", progress: 0, tasks: [] };
}

/** Every stage of the project with its details and position, ready to save. */
export function savedStageDetails(project: StagedProject): ProjectStages {
  return Object.fromEntries(
    stageNames(project).map((name, position) => [name, { ...stageDetailsFor(project, name), position }]),
  );
}

/** Stages for a new project: the first one is current and starts with the project's status. */
export function newProjectStages(names: string[], status: ProjectStatus): ProjectStages {
  return Object.fromEntries(
    names.map((name, position) => [name, { status: position === 0 ? status : "planning", progress: 0, tasks: [], position }]),
  );
}

export function stageProgress(stage: ProjectStageDetails) {
  if (stage.status === "completed") return 100;
  return stage.tasks.length ? taskProgress(stage.tasks) : stage.progress;
}

export function projectProgress(project: StagedProject) {
  if (!hasStages(project.stageDetails)) return project.progress;
  if (project.status === "completed") return 100;
  const names = stageNames(project);
  // Moving on to a stage means the untouched ones before it are finished, even if nobody ticked
  // them off. A stage someone tracked (status, progress or tasks) keeps its own number.
  const at = names.indexOf(project.stage);
  const untouched = (d: ProjectStageDetails) => d.status === "planning" && !d.progress && !d.tasks.length;
  return Math.round(
    names.reduce((total, name, i) => {
      const d = stageDetailsFor(project, name);
      return total + (i < at && untouched(d) ? 100 : stageProgress(d));
    }, 0) / names.length,
  );
}

/** Where the current stage sits: "Stage 3 of 6". */
export function stagePlace(project: Pick<StagedProject, "stage" | "stageDetails">) {
  const names = stageNames(project);
  return { index: names.indexOf(project.stage), count: names.length };
}

/* ---------------- the stage editor's draft ---------------- */

/** One stage while it is being edited. `key` stays the same when the stage is renamed. */
export interface StageRow {
  key: string;
  name: string;
  status: ProjectStatus;
  progress: number;
  tasks: Task[];
}
export interface StageDraft {
  rows: StageRow[];
  /** The key of the current stage. */
  current: string;
}

export function stageDraft(project: StagedProject): StageDraft {
  const rows = stageNames(project).map((name) => {
    const { status, progress, tasks } = stageDetailsFor(project, name);
    return { key: name, name, status, progress, tasks };
  });
  return { rows, current: project.stage };
}

/**
 * Sets a stage's status. Finishing the current stage moves the project on to the next one that
 * isn't done yet and starts it, so the client never reads that a finished stage is still current.
 */
export function withStatus(draft: StageDraft, key: string, status: ProjectStatus): StageDraft {
  const rows = draft.rows.map((r) => (r.key === key ? { ...r, status } : r));
  if (status !== "completed" || key !== draft.current) return { ...draft, rows };
  const at = rows.findIndex((r) => r.key === key);
  const next = rows.slice(at + 1).find((r) => r.status !== "completed") ?? rows.find((r) => r.status !== "completed");
  if (!next) return { ...draft, rows };
  return { current: next.key, rows: rows.map((r) => (r.key === next.key && r.status === "planning" ? { ...r, status: "active" } : r)) };
}

/** What a draft saves as: the current stage's name and every stage with its position. */
export function draftToStages(draft: StageDraft): { stage: string; stageDetails: ProjectStages } {
  const current = draft.rows.find((r) => r.key === draft.current) ?? draft.rows[0]!;
  return {
    stage: current.name.trim(),
    stageDetails: Object.fromEntries(
      draft.rows.map((r, position) => [
        r.name.trim(),
        { status: r.status, progress: r.progress, tasks: r.tasks.map((t) => ({ ...t, name: t.name.trim() })), position },
      ]),
    ),
  };
}

/** Why a stage name can't be saved, or null when it's fine. */
export function stageNameError(rows: { key: string; name: string }[], row: { key: string; name: string }) {
  const name = row.name.trim();
  if (!name) return "Give this stage a name";
  if (name.length > MAX_STAGE_NAME) return `Keep it under ${MAX_STAGE_NAME} characters`;
  const same = rows.find((r) => r.key !== row.key && r.name.trim().toLowerCase() === name.toLowerCase());
  return same ? "Another stage already has this name" : null;
}

/** A plain list of stage names that can be saved: at least one, none blank, too long or repeated. */
export function stageListOk(names: string[]) {
  const rows = names.map((name, i) => ({ key: String(i), name }));
  return rows.length > 0 && rows.length <= MAX_STAGES && rows.every((r) => !stageNameError(rows, r));
}

/** Problems that block saving a draft: bad names, a stage list that is empty or too long, unnamed tasks. */
export function draftProblems(draft: StageDraft) {
  const problems: string[] = [];
  if (!draft.rows.length) problems.push("Add at least one stage");
  if (draft.rows.length > MAX_STAGES) problems.push(`A project can have up to ${MAX_STAGES} stages`);
  if (draft.rows.some((r) => stageNameError(draft.rows, r))) problems.push("Fix the stage names marked in red");
  if (draft.rows.some((r) => r.tasks.some((t) => !t.name.trim()))) problems.push("Name every task, or remove the empty ones");
  return problems;
}
