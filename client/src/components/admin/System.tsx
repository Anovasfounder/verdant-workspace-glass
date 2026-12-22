"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { bytes } from "@/data/admin";
import { Meter } from "./Charts";
import { Empty, useFounder } from "./data";
import { Card, Kpi } from "./Kit";

const n = (v: number) => v.toLocaleString("en-IN");
const rowLabels = { workspaces: "Workspaces", members: "Active teammates", clients: "Clients", projects: "Projects", messages: "Chat messages", records: "Records", files: "Project files", waitlist: "Waitlist" } as const;

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 border-b border-[var(--hairline)] py-2.5 last:border-0"><dt className="text-muted-foreground">{k}</dt><dd className="truncate text-right font-medium [font-feature-settings:'tnum']">{v}</dd></div>;
}

export function SystemPage() {
  const { system } = useFounder();
  const { db, latency, services, deploy, leeCap, leeModels } = system;
  const missing = services.filter((s) => !s.ok).length;
  return (
    <div>
      <SectionHead eyebrow="System" title="System" sub="What this server is set up with, and what the database holds. Read when the page loads." />

      <div className="gap-g grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Services set up" value={`${services.length - missing} of ${services.length}`} note={missing ? `${missing} missing keys` : "all keys present"} />
        <Kpi i={1} label="Database round trip" value={latency === null ? "—" : `${latency} ms`} note="from this server to Neon" />
        <Kpi i={2} label="Database size" value={db ? bytes(db.dbBytes) : "—"} note="Neon free plan holds 0.5 GB" />
        <Kpi i={3} label="Files stored" value={db ? bytes(db.storage.files + db.storage.attachments) : "—"} note={db ? `${db.storage.trash} waiting to be deleted` : undefined} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card i={1} title="Services" sub="Keys this server has (values never shown)">
          <ul className="flex flex-col">
            {services.map((s) => (
              <li key={s.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                <span className="status-chip admin-viz type-footnote shrink-0"><i style={{ background: s.ok ? "var(--good)" : "var(--crit)" }} />{s.ok ? "Set" : "Missing"}</span>
                <span className="min-w-0 flex-1">
                  <span className="type-subhead block truncate font-medium">{s.label}</span>
                  <span className="type-footnote block truncate text-muted-foreground">{s.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="gap-g flex min-w-0 flex-col">
          <Card i={2} title="Lee today" sub={`Shared daily cap ${n(leeCap)} (LEE_DAILY_CAP)`}>
            {db ? (
              <>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <span className="t-num font-semibold">{n(db.lee.today)}</span>
                  <span className="type-footnote text-muted-foreground">{Math.round((db.lee.today / leeCap) * 100)}% of the cap</span>
                </div>
                <Meter value={db.lee.today} cap={leeCap} />
                <dl className="type-subhead mt-3">
                  <Row k="People who asked" v={n(db.lee.people)} />
                  <Row k="Hit their 150 a day" v={n(db.lee.limited)} />
                  <Row k="Quick models, in order" v={leeModels.length ? leeModels.join(", ") : "deepseek-v4-flash (default)"} />
                </dl>
              </>
            ) : <p className="type-subhead text-muted-foreground">Needs migration 0026.</p>}
          </Card>
          <Card i={3} title="Deployment">
            <dl className="type-subhead">
              <Row k="Environment" v={deploy.env} />
              <Row k="Commit" v={deploy.commit ? `${deploy.commit}${deploy.branch ? ` on ${deploy.branch}` : ""}` : "not on Vercel"} />
              {deploy.message && <Row k="Message" v={deploy.message} />}
              {deploy.region && <Row k="Region" v={deploy.region} />}
            </dl>
          </Card>
        </div>
      </div>

      {db ? (
        <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3">
          <Card i={4} title="What's stored" sub="Rows across every workspace">
            <dl className="type-subhead">{(Object.keys(rowLabels) as (keyof typeof rowLabels)[]).map((k) => <Row key={k} k={rowLabels[k]} v={n(db.rows[k])} />)}</dl>
          </Card>
          <Card i={5} title="Storage">
            <dl className="type-subhead">
              <Row k="Project files" v={bytes(db.storage.files)} />
              <Row k="Chat attachments" v={bytes(db.storage.attachments)} />
              <Row k="Removed, not yet deleted" v={n(db.storage.trash)} />
            </dl>
          </Card>
          <Card i={6} title="Connections and portals">
            <dl className="type-subhead">
              <Row k="Google connected" v={n(db.connections.google)} />
              <Row k="Zoom connected" v={n(db.connections.zoom)} />
              <Row k="Portal links on" v={n(db.portal.links)} />
              <Row k="Client browsers allowed" v={n(db.portal.approved)} />
              <Row k="Waiting for approval" v={n(db.portal.pending)} />
              <Row k="Public pages" v={n(db.pages)} />
              <Row k="Founders" v={n(db.founders)} />
            </dl>
          </Card>
        </div>
      ) : (
        <div className="mt-[var(--gap)]"><Empty title="Database figures can't be read yet">Apply migration 0026 (bun run db:migrate).</Empty></div>
      )}
    </div>
  );
}
