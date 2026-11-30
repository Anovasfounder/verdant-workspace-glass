import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { PaymentsPage } from "@/components/portal/ClientPayments";
import { clientUser } from "@/data/client";

export const Route = createFileRoute("/client_/payments")({
  head: () => ({
    meta: [
      { title: "Payments · Client Portal" },
      { name: "description", content: "Pay open requests, follow your payment plan and download receipts for everything you've paid." },
      { property: "og:title", content: "Payments · Client Portal" },
      { property: "og:description", content: "Pay open requests, follow your payment plan and download receipts for everything you've paid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="client-theme min-h-screen overflow-x-clip">
      <ClientSidebar active="payments" />
      <ClientMobileBar active="payments" />
      <QuickDock storageKey="client-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <PaymentsPage top={<ClientTopPill freelancer={clientUser.freelancer} />} />
      </main>
    </div>
  );
}
