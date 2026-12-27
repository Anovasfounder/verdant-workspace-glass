import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Hero";
import { LandingJsonLd } from "@/components/landing/Landing";
import { Faq } from "@/components/landing/More";
import { PricingPage } from "@/components/landing/Plans";
import { SITE_URL, SOCIAL_IMAGE } from "@/lib/site";
import { SITE_PLANS } from "@/data/pricing";
import { livePricing } from "@/server/pricing";
import "@/components/landing/landing.css";

const title = "Pricing · Quicklee";
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// The prices in the description follow Admin → Pricing.
export async function generateMetadata(): Promise<Metadata> {
  await livePricing();
  const pro = SITE_PLANS.freelancer.find((p) => p.id === "pro") ?? SITE_PLANS.freelancer[1]!;
  const agencyFrom = Math.min(...SITE_PLANS.agency.map((p) => p.monthly));
  const description = `Plans for freelancers and agencies. Starter is free; ${pro.name} ${rs(pro.monthly)} a month; agency plans from ${rs(agencyFrom)} a month. Pay yearly and get two months free. In rupees.`;
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: "/pricing" },
    openGraph: { title, description, url: "/pricing", siteName: "Quicklee", type: "website", locale: "en_IN", images: [SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SOCIAL_IMAGE] },
  };
}

/** Plans (freelancer / agency, monthly / yearly), the full comparison, the FAQ and the footer. */
export default async function Page() {
  await livePricing(); // the structured data (LandingJsonLd) is drawn here on the server
  return (
    <main className="ql">
      <Nav />
      <PricingPage />
      <section className="ql-sheet ql-under z-[4] bg-[var(--l-bg)]"><Faq /></section>
      <Footer />
      <LandingJsonLd />
    </main>
  );
}
