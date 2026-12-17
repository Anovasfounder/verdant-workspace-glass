import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { SITE_URL } from "@/lib/site";

const title = "Quicklee · Run every client. Get paid in full.";
const description = "Leads, projects, a client portal, GST invoices and payments in one workspace for freelancers and studios. Free for your first 3 clients.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Quicklee", type: "website", locale: "en_IN", images: [{ url: "/brand/quicklee-icon-app.png", alt: "Quicklee" }] },
  twitter: { card: "summary", title, description, images: ["/brand/quicklee-icon-app.png"] },
};

/** Served at `/` to anyone signed out (the rewrite is in proxy.ts). Signed-in people can still see it at /home. */
export default function Page() {
  return <Landing />;
}
