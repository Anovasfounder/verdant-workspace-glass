import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Hero";
import { Pricing } from "@/components/landing/Pricing";
import "@/components/landing/landing.css";

export const metadata = {
  title: "Pricing · Quicklee",
  description: "Compare Quicklee Starter, Pro and Agency plans, monthly and yearly costs, and what's included.",
};

export default function Page() {
  return (
    <main className="ql">
      <Nav />
      <section className="ql-sheet z-[4] bg-[var(--l-sheet)] pb-20 pt-36">
        <div className="ql-wrap">
          <h1 className="ql-h2 text-center">Quicklee <span className="ql-accent">pricing</span></h1>
          <p className="ql-lead mt-4 text-center">Start free with three clients. Upgrade for unlimited projects or a shared workspace.</p>
          <Pricing />
        </div>
      </section>
      <Footer cta={false} />
    </main>
  );
}
