import type { Metadata } from "next";
import { PortalMessage } from "@/components/portal/ClientJoin";
import { StudioPage } from "@/components/marketing/StudioPage";
import { dbConfigured } from "@/db/client";
import { slugRe } from "@/data/marketing";
import { siteLocked } from "@/lib/site";
import { publicPage } from "@/server/marketing";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const load = async (slug: string, count: boolean) => (dbConfigured && slugRe.test(slug) ? publicPage(slug, count).catch(() => null) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = siteLocked ? null : await load(slug, false);
  if (!p) return { title: "Page not found", robots: { index: false, follow: false } };
  return { title: p.studio, description: p.tagline || `Work with ${p.studio}.`, openGraph: { title: p.studio, description: p.tagline || undefined } };
}

/** A studio's public page (Marketing → your page): what they do, reviews, and an enquiry form that lands in Leads. */
export default async function Page({ params, searchParams }: Props) {
  if (siteLocked) return null;
  const { slug } = await params;
  const q = await searchParams;
  // The studio's own "open" button adds ?preview=1 so their visits aren't counted.
  const page = await load(slug, !q["preview"]);
  if (!page) return <PortalMessage title="This page isn't available" sub="The link may have changed, or the studio has switched its page off." />;
  return <StudioPage slug={slug} page={page} referred={!!q["ref"]} />;
}
