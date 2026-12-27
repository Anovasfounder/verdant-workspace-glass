import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import type { SheetDef } from "@/components/portal/Sheet";
import { Skeleton } from "@/components/portal/Skeleton";

// Founder console sections. Each opens as a sheet over Pulse (/admin?sheet=revenue) and is
// its own code chunk, fetched while the browser is idle.
function lazyNamed(load: () => Promise<Record<string, unknown>>, name: string) {
  let p: Promise<Record<string, unknown>> | null = null;
  const preload = () => (p ??= load().catch((e: unknown) => { p = null; throw e; }));
  const C = lazy(() => preload().then((m) => ({ default: m[name] as ComponentType })));
  return { C, preload };
}
const wrap = (skeleton: string, node: ReactNode) => <div className="admin-viz"><Suspense fallback={<Skeleton id={skeleton} />}>{node}</Suspense></div>;

const Revenue = lazyNamed(() => import("./Revenue"), "RevenuePage");
const Payments = lazyNamed(() => import("./Payments"), "PaymentsPage");
const Workspaces = lazyNamed(() => import("./Workspaces"), "WorkspacesPage");
const Growth = lazyNamed(() => import("./Growth"), "GrowthPage");
const Requests = lazyNamed(() => import("./Requests"), "RequestsPage");
const Queries = lazyNamed(() => import("./Queries"), "QueriesPage");
const Seasons = lazyNamed(() => import("./Seasons"), "SeasonsPage");
const System = lazyNamed(() => import("./System"), "SystemPage");
const LeeAnswers = lazyNamed(() => import("./LeeAnswers"), "LeeAnswersPage");
const Gifts = lazyNamed(() => import("./Gifts"), "GiftsPage");
const Pricing = lazyNamed(() => import("./Pricing"), "PricingPage");
const Coupons = lazyNamed(() => import("./Coupons"), "CouponsPage");
const Affiliates = lazyNamed(() => import("./Affiliates"), "AffiliatesPage");

export const adminSheets: SheetDef[] = [
  { id: "revenue", title: "Revenue", eyebrow: "Founder", skeleton: "admin", preload: Revenue.preload, render: () => wrap("admin", <Revenue.C />) },
  { id: "payments", title: "Payments", eyebrow: "Founder", skeleton: "admin", preload: Payments.preload, render: () => wrap("admin", <Payments.C />) },
  { id: "workspaces", title: "Workspaces", eyebrow: "Founder", skeleton: "clients", preload: Workspaces.preload, render: () => wrap("clients", <Workspaces.C />) },
  { id: "gifts", title: "Gifts", eyebrow: "Founder", skeleton: "admin", preload: Gifts.preload, render: () => wrap("admin", <Gifts.C />) },
  { id: "pricing", title: "Pricing", eyebrow: "Founder", skeleton: "admin", preload: Pricing.preload, render: () => wrap("admin", <Pricing.C />) },
  { id: "coupons", title: "Coupons", eyebrow: "Founder", skeleton: "admin", preload: Coupons.preload, render: () => wrap("admin", <Coupons.C />) },
  { id: "affiliates", title: "Affiliates", eyebrow: "Founder", skeleton: "admin", preload: Affiliates.preload, render: () => wrap("admin", <Affiliates.C />) },
  { id: "growth", title: "Growth", eyebrow: "Founder", skeleton: "admin", preload: Growth.preload, render: () => wrap("admin", <Growth.C />) },
  { id: "requests", title: "Requests", eyebrow: "Founder", skeleton: "admin", preload: Requests.preload, render: () => wrap("admin", <Requests.C />) },
  { id: "queries", title: "Queries", eyebrow: "Founder", skeleton: "admin-queries", preload: Queries.preload, render: () => wrap("admin-queries", <Queries.C />) },
  { id: "seasons", title: "Seasons", eyebrow: "Founder", skeleton: "admin", preload: Seasons.preload, render: () => wrap("admin", <Seasons.C />) },
  { id: "lee", title: "Lee's answers", eyebrow: "Founder", skeleton: "admin", preload: LeeAnswers.preload, render: () => wrap("admin", <LeeAnswers.C />) },
  { id: "system", title: "System", eyebrow: "Founder", skeleton: "admin", preload: System.preload, render: () => wrap("admin", <System.C />) },
];
