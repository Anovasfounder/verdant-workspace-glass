import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  GitBranch,
  ListFilter,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { Segmented, Widget } from "./Widgets";
import { SecLabel } from "./HomeSections";
import { tabSwap } from "./reveal";
import {
  availableModules,
  modules,
  runDeep,
  type Command,
  type DeepInput,
  type DeepReport,
  type Finding,
  type Module,
} from "@/data/lee-deep";
import { usePipeline } from "@/lib/pipeline-store";
import { useAccess } from "./Workspace";
import { useBoard } from "./marketing/store";
import "./lee-deep.css";

const titles = {
  ...modules,
  business: "Business overview",
  attention: "Follow-ups",
};
const icons: Record<Command, GlossName> = {
  business: "analytics",
  attention: "todo",
  money: "wallet",
  leads: "analytics",
  projects: "folder",
  documents: "documents",
  clients: "users",
  meetings: "calendar",
  marketing: "megaphone",
};
const hints = {
  money: "Payments and unpaid invoices",
  leads: "Pipeline and closed deals",
  projects: "Progress and deadlines",
  documents: "Signatures and edits",
  clients: "Status and portal access",
  meetings: "Schedule and booked time",
  marketing: "Content calendar",
};
const tones: Record<Module, string> = {
  money: "mint",
  leads: "rose",
  projects: "lime",
  documents: "peach",
  meetings: "lime",
  clients: "mint",
  marketing: "rose",
};
const colors = [
  "#68baff",
  "#bb94ff",
  "#4dd6bc",
  "#ffaf63",
  "#ff82b9",
  "#86d884",
  "#8799ff",
];
const tint = (i: number) =>
  ({ "--lane": colors[i % colors.length] }) as CSSProperties;
const format = (module: Module, n: number) =>
  (module === "money" ? "₹" : "") + n.toLocaleString("en-IN");

export function LeeDeep(
  props: Pick<DeepInput, "projects" | "clients" | "meetings">,
) {
  const { can, agency, actor } = useAccess();
  const scope = agency && !actor ? [] : availableModules(can);
  // A permission change discards even a previously generated report.
  return (
    <DeepWorkspace
      key={JSON.stringify([scope, actor?.projects])}
      {...props}
      scope={scope}
    />
  );
}

function DeepWorkspace({
  scope,
  ...props
}: Pick<DeepInput, "projects" | "clients" | "meetings"> & { scope: Module[] }) {
  const pipeline = usePipeline();
  const { board, demo } = useBoard();
  const reduced = useReducedMotion();
  const [report, setReport] = useState<DeepReport | null>(null);
  const [playing, setPlaying] = useState(false);
  const finish = useCallback(() => setPlaying(false), []);
  const [filter, setFilter] = useState("All");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detail, setDetail] = useState<Finding | null>(null);
  const body = useRef<HTMLDivElement>(null);
  function run(command: Command) {
    setDetail(null);
    setReport(
      runDeep(
        command,
        scope,
        { ...props, pipeline, posts: board.posts },
        new Date(),
      ),
    );
    setPlaying(!reduced);
  }
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    body.current?.focus({ preventScroll: true });
  }, [report, playing, detail]);
  if (!scope.length)
    return (
      <p className="type-body p-5">
        No reports are available with your current module access.
      </p>
    );
  const command = detail?.module ?? report?.command;
  const wideList = filter === "All" ? "ld-columns" : "ld-filtered";
  const back = () => (detail ? setDetail(null) : setReport(null));
  return (
    <div
      className="ld-scroll"
      ref={body}
      tabIndex={-1}
      aria-label="Lee Deep reports"
    >
      <div className="ld-inner">
        {!report || !command ? (
          <>
            <div className="ld-row mb-5">
              <h2 className="type-title-1">Reports</h2>
              <button
                className="gloss-btn ld-control type-subhead"
                aria-label="Filter reports"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <ListFilter size={16} />
                {filter}
              </button>
            </div>
            {filtersOpen && (
              <Segmented
                id="deep-filter"
                size="sm"
                value={filter}
                onChange={setFilter}
                className="mb-5 w-fit"
                items={["All", "One-time", "Modules"].map((id) => ({
                  id,
                  label: id,
                }))}
              />
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={filter} {...tabSwap} className={wideList}>
                {filter !== "Modules" && (
                  <div className="ld-group">
                    <SecLabel no="01" title="Workspace" />
                    <button
                      className="ld-hero stat-card stat-mint"
                      onClick={() => run("business")}
                    >
                      <span className="ld-row">
                        <GlossIcon name="analytics" className="!size-12" />
                        <span className="ink-ball grid size-11 place-items-center rounded-full">
                          <ArrowUpRight size={20} />
                        </span>
                      </span>
                      <span className="type-title-2 mt-5 block">
                        {titles.business}
                      </span>
                      <span className="type-subhead mt-1 block text-foreground/70">
                        {scope.length}{" "}
                        {scope.length === 1 ? "module" : "modules"} · All time
                      </span>
                    </button>
                    <div className="ld-list glass bg-glass-strong">
                      <ReportRow
                        id="attention"
                        title="Follow-ups"
                        subtitle="Payments, reviews and next steps"
                        onClick={() => run("attention")}
                      />
                    </div>
                  </div>
                )}
                {filter !== "One-time" && (
                  <div className="ld-group">
                    <SecLabel
                      no={filter === "All" ? "02" : "01"}
                      title="By module"
                      count={scope.length}
                    />
                    <div className="ld-list glass bg-glass-strong">
                      {scope.map((key) => (
                        <ReportRow
                          key={key}
                          id={key}
                          title={titles[key]}
                          subtitle={hints[key]}
                          onClick={() => run(key)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </>
        ) : (
          <>
            <div className="ld-row mb-4">
              <button
                data-lee-dismiss
                className="ld-control gloss-btn type-subhead"
                onClick={back}
              >
                <ArrowLeft size={15} />
                {detail ? titles[report.command] : "Reports"}
              </button>
              {!playing && !detail && (
                <div className="lee-controls">
                  <button
                    className="lee-control"
                    aria-label="Replay analysis"
                    title="Replay analysis"
                    onClick={() => setPlaying(true)}
                  >
                    <RotateCcw size={16} />
                  </button>
                  <button
                    className="lee-control"
                    aria-label="Run again"
                    title="Run again"
                    onClick={() => run(command)}
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              )}
            </div>
            <h2 className="type-title-1" aria-live="polite">
              {titles[command]}
            </h2>
            <p className="type-footnote mb-5 mt-1 text-muted-foreground">
              {demo && "Demo · "}
              {report.at.toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            {playing ? (
              <Trace
                key={report.at.getTime()}
                report={report}
                finish={finish}
              />
            ) : (
              <motion.div key={command} {...tabSwap}>
                {detail ? (
                  <ModuleReport finding={detail} />
                ) : (
                  <Results report={report} open={setDetail} />
                )}
              </motion.div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ReportRow({
  id,
  title,
  subtitle,
  value,
  onClick,
}: {
  id: Command;
  title: string;
  subtitle?: string | undefined;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="ld-choice" onClick={onClick}>
      <GlossIcon name={icons[id]} className="!size-9" />
      <span className="ld-copy">
        <span className="min-w-0 flex-1">
          <span className="type-callout block">{title}</span>
          {subtitle && (
            <span className="type-footnote mt-0.5 block text-muted-foreground">
              {subtitle}
            </span>
          )}
        </span>
        {value && <span className="type-callout">{value}</span>}
        <ChevronRight className="shrink-0 text-muted-foreground" size={16} />
      </span>
    </button>
  );
}

// Playback of a completed local calculation. One lane per module, or per group
// within a single module. Playback time is independent of computation time.
function Trace({ report, finish }: { report: DeepReport; finish: () => void }) {
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);
  const only = report.findings.length === 1 ? report.findings[0] : null;
  const lanes = only
    ? only.breakdown.map(([label, n]) => ({
        label,
        n,
        value: format(only.module, n),
        result: label + " · " + format(only.module, n),
      }))
    : report.findings.map((f) => ({
        label: modules[f.module],
        n: f.records,
        value: String(f.records),
        result: f.records
          ? f.label + " · " + f.value
          : modules[f.module] + " · No records",
      }));
  const max = Math.max(1, ...lanes.map((l) => l.n));
  const end = lanes.length + 2;
  const done = step >= end;
  useEffect(() => {
    if (paused || done) return;
    const timer = window.setTimeout(
      () => setStep((v) => v + 1),
      step === 0 ? 520 : 390,
    );
    return () => window.clearTimeout(timer);
  }, [paused, step, done]);
  useEffect(() => {
    if (!done || paused) return;
    const timer = window.setTimeout(finish, 650);
    return () => window.clearTimeout(timer);
  }, [done, paused, finish]);
  const status =
    step === 0
      ? "Reading records"
      : step <= lanes.length
        ? lanes[step - 1]!.result
        : done
          ? "Report ready"
          : "Preparing report";
  return (
    <section className="ld-trace ink-fixed rise-in">
      <div className="ld-row px-4 py-3">
        <span className="flex items-center gap-2">
          <GitBranch size={16} />
          Analysis
        </span>
        <button
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => setPaused(!paused)}
        >
          {step}/{end}
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
      <div className="ld-row border-t border-white/10 px-4 py-2">
        <span role="status">
          <span key={step} className="ld-event">
            {status}
          </span>
        </span>
        <button className="shrink-0" onClick={finish}>
          View report
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="ld-track">
        <div className="ld-row type-footnote mb-2">
          <span>Snapshot</span>
          <span>Breakdown</span>
          <span>Report</span>
        </div>
        <div className="ld-routes">
          <svg
            aria-hidden
            preserveAspectRatio="none"
            viewBox={`0 0 300 ${lanes.length * 36}`}
          >
            {lanes.map(({ label }, i) => {
              const x = 44 - i * 5,
                y = 18 + i * 36;
              return (
                <path
                  key={label}
                  d={`M4 2 H${x - 8} Q${x} 2 ${x} 10 V${y - 8} Q${x} ${y} ${x + 8} ${y} H${292 - x} Q${300 - x} ${y} ${300 - x} ${y - 8} V10 Q${300 - x} 2 ${308 - x} 2 H296`}
                  fill="none"
                  stroke={colors[i]}
                  strokeWidth="1.4"
                  pathLength="1"
                  data-on={step > i}
                />
              );
            })}
          </svg>
          {lanes.map(({ label }, i) => (
            <div
              key={label}
              className="ld-lane"
              data-on={step > i}
              style={tint(i)}
            >
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div
          aria-hidden
          className="ld-playhead"
          style={{ left: 4 + (92 * step) / end + "%" }}
        />
      </div>
      <div className="p-4">
        <div className="ld-row mb-3">
          <span>{only ? "Breakdown" : "Records by module"}</span>
        </div>
        {lanes.map(({ label, n, value }, i) => (
          <div key={label} className="ld-meter" style={tint(i)}>
            <span>{label}</span>
            <div>
              <div style={{ width: (step > i ? (100 * n) / max : 0) + "%" }} />
            </div>
            <span>{step > i ? value : "–"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Results({
  report,
  open,
}: {
  report: DeepReport;
  open: (f: Finding) => void;
}) {
  const filled = report.findings.filter((f) => f.records);
  const empty = report.findings.filter((f) => !f.records);
  if (!filled.length)
    return (
      <Widget>
        <div className="ld-empty">No records yet</div>
      </Widget>
    );
  const actions = filled.filter((f) => f.action);
  const followUps = (
    <div className="ld-list glass bg-glass-strong">
      {actions.length === 0 && (
        <div className="ld-empty">
          <CircleCheck size={22} />
          No follow-ups due
        </div>
      )}
      {actions.map((f) => {
        const [title, meta] = f.action!.split("\n");
        return (
          <ReportRow
            key={f.module}
            id={f.module}
            title={title!}
            subtitle={meta ?? titles[f.module]}
            onClick={() => open(f)}
          />
        );
      })}
    </div>
  );
  if (report.command === "attention") return followUps;
  if (report.command !== "business")
    return <ModuleReport finding={filled[0]!} />;
  const top = filled.slice(0, 3);
  const other = filled.slice(top.length);
  return (
    <>
      <div className="ld-columns">
        <div className="ld-group">
          <SecLabel no="01" title="Key figures" />
          <button className="ld-feature" onClick={() => open(top[0]!)}>
            <Headline finding={top[0]!} linked />
          </button>
          {top.length > 1 && (
            <div className="ld-tiles">
              {top.slice(1).map((f) => (
                <button
                  key={f.module}
                  className={`stat-card stat-${tones[f.module]} ld-tile`}
                  onClick={() => open(f)}
                >
                  <span className="ld-row type-footnote">
                    {f.label}
                    <ArrowUpRight size={15} className="shrink-0" />
                  </span>
                  <span className="type-title-2 mt-3 block">{f.value}</span>
                </button>
              ))}
            </div>
          )}
          {!!other.length && (
            <div className="ld-list glass bg-glass-strong">
              {other.map((f) => (
                <ReportRow
                  key={f.module}
                  id={f.module}
                  title={f.label}
                  value={f.value}
                  onClick={() => open(f)}
                />
              ))}
            </div>
          )}
        </div>
        <div className="ld-group">
          <SecLabel no="02" title="Follow-ups" count={actions.length} />
          {followUps}
          {filled
            .filter((f) => f.pattern)
            .map((f) => (
              <button
                key={f.module}
                onClick={() => open(f)}
                className="ld-pattern glass type-subhead"
              >
                <GlossIcon name={icons[f.module]} className="!size-8" />
                <span>{f.pattern}</span>
                <ArrowUpRight className="shrink-0" size={16} />
              </button>
            ))}
        </div>
      </div>
      {empty.length > 0 && (
        <p className="type-footnote mt-5 text-muted-foreground">
          No records in {empty.map((f) => titles[f.module]).join(", ")}.
        </p>
      )}
    </>
  );
}

// The ring compares amounts on the same basis as Money, including GST.
function Headline({
  finding: f,
  linked = false,
}: {
  finding: Finding;
  linked?: boolean;
}) {
  const cash = f.collections;
  const total = cash ? cash.received + cash.outstanding : 0;
  const pct = cash && total ? (100 * cash.received) / total : null;
  return (
    <span className={`stat-card stat-${tones[f.module]} ld-summary`}>
      <span className="ld-row">
        <span className="min-w-0">
          <span className="type-subhead block">{f.label}</span>
          <span className="display-num t-num mt-1.5 block">{f.value}</span>
          {cash && total > 0 && (
            <span className="type-footnote mt-2 block text-foreground/70">
              of {format("money", total)} invoiced
            </span>
          )}
          {!cash && (
            <span className="type-subhead mt-3 block text-foreground/75">
              {f.detail}
            </span>
          )}
        </span>
        {pct !== null ? (
          <span className="ld-ring">
            <svg aria-hidden viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" />
              <circle
                cx="50"
                cy="50"
                r="42"
                pathLength="100"
                opacity={pct === 0 ? 0 : 1}
                strokeDasharray={`${pct} 100`}
              />
            </svg>
            <span className="type-headline">{Math.round(pct)}%</span>
          </span>
        ) : (
          <GlossIcon name={icons[f.module]} className="!size-12" />
        )}
      </span>
      {cash && (
        <span className="ld-amounts">
          <span>
            <span className="type-footnote">Outstanding</span>
            <span className="type-headline">
              {format("money", cash.outstanding)}
            </span>
          </span>
          <span>
            <span className="type-footnote">Overdue</span>
            <span className="type-headline">
              {format("money", cash.overdue)}
            </span>
          </span>
          {linked && (
            <span className="gloss-btn grid size-10 shrink-0 place-items-center rounded-full">
              <ArrowUpRight size={16} />
            </span>
          )}
        </span>
      )}
    </span>
  );
}

function ModuleReport({ finding: f }: { finding: Finding }) {
  const total = f.breakdown.reduce((sum, [, n]) => sum + n, 0);
  const groups = f.breakdown.filter(([, n]) => n > 0);
  const groupColor = (label: string, i: number) => {
    const cashTones: Record<string, string> = {
      Received: "mint",
      Open: "lime",
      Overdue: "peach",
      "To verify": "rose",
    };
    const tone = f.collections
      ? cashTones[label]
      : ["lime", "rose", "mint", "peach"][i];
    return tone
      ? ({ "--lane": `var(--stat-${tone})` } as CSSProperties)
      : tint(i);
  };
  const chart = f.chart;
  const max =
    chart?.unit === "percent"
      ? 100
      : Math.max(1, ...(chart?.rows.map(([, v]) => v) ?? []));
  return (
    <div className="ld-columns">
      <div className="ld-group">
        <Headline finding={f} />
        {total > 0 && (
          <Widget innerClassName="p-pad">
            <h3 className="type-headline">
              {f.module === "money"
                ? "Invoice totals"
                : titles[f.module] + " by status"}
            </h3>
            <div className="ld-stack" aria-hidden>
              {groups.map(([label, n], i) => (
                <span
                  key={label}
                  style={{
                    ...groupColor(label, i),
                    width: (100 * n) / total + "%",
                  }}
                />
              ))}
            </div>
            {groups.map(([label, n], i) => (
              <div key={label} className="ld-row type-subhead mt-2.5">
                <span className="ld-key" style={groupColor(label, i)}>
                  {label === "Open" && f.module === "money"
                    ? "Pending"
                    : label.charAt(0).toUpperCase() + label.slice(1)}
                </span>
                <span className="font-medium">{format(f.module, n)}</span>
              </div>
            ))}
          </Widget>
        )}
      </div>
      <div className="ld-group">
        {chart && chart.rows.length > 0 && (
          <Widget innerClassName="p-pad">
            <h3 className="type-headline">{chart.title}</h3>
            {chart.rows.map(([name, n], i) => (
              <div key={i} className="mt-4">
                <div className="ld-row type-subhead">
                  <span>{name}</span>
                  <span className="shrink-0 font-medium">
                    {chart.unit === "amount"
                      ? format("money", n)
                      : n.toLocaleString("en-IN")}
                    {chart.unit === "percent"
                      ? "%"
                      : chart.unit === "minutes"
                        ? " min"
                        : ""}
                  </span>
                </div>
                <div aria-hidden className="ld-bar">
                  <span
                    style={{
                      width: (100 * n) / max + "%",
                      background: `var(--stat-${tones[f.module]})`,
                    }}
                  />
                </div>
              </div>
            ))}
          </Widget>
        )}
        {(f.pattern || f.action) && (
          <div className="ld-list glass bg-glass-strong">
            {f.pattern && (
              <div className="ld-pattern type-subhead">
                <GlossIcon name="pulse" className="!size-9" />
                {f.pattern}
              </div>
            )}
            {f.action && (
              <div className="ld-pattern type-subhead">
                <GlossIcon name="todo" className="!size-9" />
                <span className="whitespace-pre-line">{f.action}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
