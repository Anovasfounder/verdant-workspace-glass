import { livePricing } from "@/server/pricing";
import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { SITE_URL, SOCIAL_IMAGE } from "@/lib/site";

const title = "Quicklee · Run every client. Get paid in full.";
const description = "Leads, projects, a client portal, GST invoices and payments in one workspace for freelancers and studios. Free for your first 3 clients.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Quicklee", type: "website", locale: "en_IN", images: [SOCIAL_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [SOCIAL_IMAGE] },
};

/** Served at `/` to anyone signed out (the rewrite is in proxy.ts). Signed-in people can still see it at /home. */
export default async function Page() {
  await livePricing(); // prices changed in Admin → Pricing, for the server-drawn parts of the page
  return <Landing />;
}
