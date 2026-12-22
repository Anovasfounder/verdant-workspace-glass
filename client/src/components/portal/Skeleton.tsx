import { StateArt } from "@/components/brand/StateArt";
import { Component, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

/*
 * Skeleton screens: one per section, shaped like its real layout, shown while the
 * section loads. A single light sweep moves across the whole skeleton (one transform
 * animation, so it costs nothing on the main thread).
 */
const B = ({ c = "" }: { c?: string }) => <div className={`rounded-full bg-skeleton ${c}`} />;
const Card = ({ c = "", children }: { c?: string; children?: ReactNode }) => (
  <div className={`widget ${c}`}><div className="widget-inner h-full space-y-3 p-5">{children}</div></div>
);
const Row = () => (
  <div className="flex items-center gap-3 py-1.5">
    <div className="h-10 w-10 shrink-0 rounded-full bg-skeleton" />
    <div className="min-w-0 flex-1 space-y-2"><B c="h-3 w-2/3" /><B c="h-2.5 w-1/3" /></div>
    <B c="h-8 w-16" />
  </div>
);
const Rows = ({ n }: { n: number }) => <>{Array.from({ length: n }, (_, i) => <Row key={i} />)}</>;
const Head = ({ button }: { button?: boolean }) => (
  <div className="mb-6 flex items-end justify-between gap-3">
    <div className="space-y-2.5"><B c="h-3 w-28" /><B c="h-7 w-44" /><B c="h-3 w-56" /></div>
    {button && <B c="h-11 w-32" />}
  </div>
);
const Grid = ({ n, c, item }: { n: number; c: string; item: string }) => (
  <div className={`grid gap-4 ${c}`}>{Array.from({ length: n }, (_, i) => <div key={i} className={`rounded-[28px] bg-skeleton-2 ${item}`} />)}</div>
);

const layouts: Record<string, () => ReactNode> = {
  leads: () => (<>
    <Head button />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3"><Card c="h-60"><B c="h-3 w-24" /><B c="h-9 w-40" /></Card><Card c="h-60"><Rows n={3} /></Card><Card c="h-60"><Rows n={3} /></Card></div>
    <div className="mt-6 flex gap-3"><B c="h-10 w-64" /><B c="h-10 flex-1" /></div>
    <Grid n={4} c="mt-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" item="h-72" />
  </>),
  chats: () => (<>
    <Head />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[360px_1fr]">
      <Card c="h-[520px]"><B c="h-10 w-full" /><Rows n={6} /></Card>
      <Card c="hidden h-[520px] lg:block"><Rows n={1} /><div className="space-y-3 pt-4">{[60, 45, 70, 40].map((w, i) => <div key={i} style={{ width: `${w}%`, marginLeft: i % 2 ? "auto" : 0 }}><B c="h-10" /></div>)}</div></Card>
    </div>
  </>),
  marketing: () => (<>
    <Head />
    <div className="mb-5 h-11 w-full max-w-md rounded-full bg-skeleton" />
    <Card c="h-[520px]"><B c="h-10 w-full" /><Grid n={4} c="grid-cols-2 lg:grid-cols-4" item="h-64" /></Card>
  </>),
  clients: () => (<><Head button /><Card c="h-24" /><Grid n={6} c="mt-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" item="h-56" /></>),
  documents: () => (<>
    <Head button />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.6fr_1fr]">
      <div className="space-y-5"><Card><Grid n={4} c="grid-cols-2 sm:grid-cols-4" item="mx-auto h-28 w-24 rounded-[12px]" /></Card><Card><Rows n={5} /></Card></div>
      <Card c="h-fit"><Rows n={3} /></Card>
    </div>
  </>),
  money: () => (<>
    <Head />
    <B c="h-12 w-full md:w-72" />
    <Card c="mt-6"><div className="flex gap-4 overflow-hidden">{[0, 1, 2, 3].map((i) => <div key={i} className="h-48 w-60 shrink-0 rounded-[26px] bg-skeleton" />)}</div></Card>
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3"><Card c="h-64 lg:col-span-2" /><Card c="h-64" /></div>
  </>),
  tools: () => (<><Head /><Grid n={12} c="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" item="h-36" /></>),
  projects: () => (<>
    <Head />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5"><Card><Grid n={4} c="grid-cols-2 sm:grid-cols-4" item="h-32 rounded-[24px]" /><Rows n={3} /></Card><Card><Grid n={3} c="grid-cols-3" item="h-40 rounded-[24px]" /></Card></div>
      <div className="space-y-5"><Card c="h-72"><B c="h-16 w-24" /><B c="h-14 w-full" /><B c="h-14 w-full" /></Card><Card c="h-48" /></div>
    </div>
  </>),
  "work-projects": () => (<><Head button /><Grid n={4} c="grid-cols-2 lg:grid-cols-4" item="h-24" /><div className="mt-6 flex gap-3"><B c="h-11 w-80" /><B c="h-11 w-64" /></div><Grid n={6} c="mt-5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" item="h-60" /></>),
  team: () => (<>
    <Head button />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
      <Card c="h-96 lg:col-span-5"><B c="h-4 w-32" /><div className="mx-auto mt-6 h-24 w-24 rounded-full bg-skeleton" /><B c="mx-auto h-3 w-32" /></Card>
      <div className="lg:col-span-7"><B c="mb-4 h-11 w-56" /><Grid n={6} c="grid-cols-1 sm:grid-cols-2" item="h-[72px]" /></div>
    </div>
  </>),
  settings: () => (<><Head /><div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[240px_1fr]"><Card c="h-fit"><Rows n={5} /></Card><div className="space-y-5"><Card c="h-56"><B c="h-4 w-40" /><B c="h-11 w-full" /><B c="h-11 w-full" /></Card><Card c="h-48"><Rows n={2} /></Card></div></div></>),
  profile: () => (<><Head /><div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1fr_1.3fr]"><Card c="h-96"><div className="mx-auto h-40 w-40 rounded-full bg-skeleton" /><B c="mx-auto h-4 w-32" /></Card><Card c="h-96"><B c="h-11 w-full" /><Grid n={8} c="grid-cols-4" item="h-20" /></Card></div></>),
  meetings: () => (<><Head /><div className="space-y-4"><Card><Rows n={3} /></Card><Card><Rows n={4} /></Card></div></>),
  "client-documents": () => (<><Head /><Grid n={4} c="grid-cols-2 lg:grid-cols-4" item="h-40" /><div className="mt-8"><B c="h-10 w-full" /></div><div className="mt-4 space-y-2.5"><Rows n={5} /></div></>),
  payments: () => (<>
    <Head />
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-5"><div className="widget"><div className="widget-inner space-y-4 p-6"><B c="h-4 w-1/3" /><B c="h-14 w-1/2" /><B c="h-3 w-full" /><B c="h-6 w-2/3" /></div><div className="mt-2 h-[76px] rounded-[26px] bg-skeleton" /></div><Card c="h-48" /></div>
      <div className="space-y-5"><Card c="h-96"><B c="h-6 w-1/2" /><div className="h-24 rounded-[22px] bg-skeleton-2" /><B c="h-12 w-full" /><B c="h-12 w-full" /></Card><Card c="h-56" /></div>
    </div>
  </>),
  // Founder console: a title, a row of number tiles, then cards side by side.
  "admin": () => (<>
    <Head />
    <Grid n={4} c="grid-cols-2 xl:grid-cols-4" item="h-32" />
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.4fr_1fr]"><Card c="h-80"><B c="h-4 w-40" /><div className="h-52 rounded-[22px] bg-skeleton-2" /></Card><Card c="h-80"><Rows n={4} /></Card></div>
  </>),
  "admin-queries": () => (<>
    <Head />
    <Grid n={4} c="grid-cols-2 xl:grid-cols-4" item="h-32" />
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1fr_360px]"><Card c="hidden h-[520px] lg:block"><Rows n={1} /></Card><Card c="h-[520px]"><Rows n={6} /></Card></div>
  </>),
  messages: () => (
    <Card c="h-[calc(100dvh-160px)] min-h-[480px]"><Rows n={1} /><div className="space-y-3 pt-2">{[55, 40, 65, 35, 50].map((w, i) => <div key={i} style={{ width: `${w}%`, marginLeft: i % 2 ? "auto" : 0 }}><B c="h-11" /></div>)}</div></Card>
  ),
};

/** The skeleton for a section id (falls back to a generic one). */
export function Skeleton({ id }: { id?: string }) {
  const L = (id && layouts[id]) || layouts["documents"]!;
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton relative overflow-hidden pt-1">
      {L()}
      <div aria-hidden className="skeleton-sweep" />
    </div>
  );
}

/** Keeps one broken section from taking down the app: shows a retry card instead. */
export class SectionBoundary extends Component<{ children: ReactNode; onRetry?: (() => unknown) | undefined }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: unknown) { console.error("Section failed to load", error); }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="widget mx-auto mt-10 max-w-md"><div className="widget-inner p-6 text-center">
        <StateArt scene="failure" />
        <p className="text-[16px] font-semibold">This section didn't load</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Check your connection and try again. Nothing you did was lost.</p>
        <button onClick={() => { this.props.onRetry?.(); this.setState({ failed: false }); }}
          className="mx-auto mt-4 flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground"><RefreshCw className="h-4 w-4" />Try again</button>
      </div></div>
    );
  }
}

/** A part of a page loading: a few rows in the shape of a list. */
export function BlockSkeleton({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="relative overflow-hidden">
      <Rows n={rows} />
      <div aria-hidden className="skeleton-sweep" />
    </div>
  );
}

/* ---------- Chat skeletons (shown while a live thread or the chat list loads) ---------- */
const bubbles: [number, boolean][] = [[56, false], [38, false], [48, true], [64, false], [34, true], [52, true], [44, false]];

/** A conversation loading: date pill and alternating bubbles, newest at the bottom. */
export function ChatSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading messages" className="relative flex h-full flex-col overflow-hidden px-3 pb-6 pt-5 sm:px-6 lg:px-8">
      <div className="mx-auto h-6 w-20 rounded-full bg-skeleton" />
      <div className="mt-auto flex flex-col gap-2.5 pt-6">
        {bubbles.map(([w, me], i) => (
          <div key={i} className={`flex items-end gap-2 ${me ? "justify-end" : ""}`}>
            {!me && <div className="h-8 w-8 shrink-0 rounded-full bg-skeleton" />}
            <div style={{ width: `${w}%` }} className={`h-11 max-w-[420px] rounded-[22px] ${me ? "rounded-br-md bg-skeleton" : "rounded-bl-md bg-skeleton-2"}`} />
          </div>
        ))}
      </div>
      <div aria-hidden className="skeleton-sweep" />
    </div>
  );
}

/** The chat list loading: thread rows shaped like the real ones. */
export function ThreadsSkeleton({ n = 5 }: { n?: number }) {
  return (
    <li aria-busy="true" aria-label="Loading chats" className="relative flex flex-col gap-2 overflow-hidden">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex min-h-[72px] items-center gap-3 rounded-[20px] bg-surface/60 px-3 py-3">
          <div className="h-11 w-11 shrink-0 rounded-full bg-skeleton" />
          <div className="min-w-0 flex-1 space-y-2"><B c="h-3 w-1/2" /><B c="h-2.5 w-4/5" /><B c="h-2 w-1/3" /></div>
        </div>
      ))}
      <div aria-hidden className="skeleton-sweep" />
    </li>
  );
}
