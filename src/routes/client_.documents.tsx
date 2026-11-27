import { createFileRoute } from "@tanstack/react-router";
import { QuickDock } from "@/components/portal/QuickDock";
import { ClientMobileBar, ClientSidebar, ClientTopPill } from "@/components/portal/ClientShell";
import { DocumentsPage } from "@/components/portal/ClientDocuments";
import { clientUser } from "@/data/client";

export const Route = createFileRoute("/client_/documents")({
  head: () => ({
    meta: [
      { title: "Documents · Client Portal" },
      { name: "description", content: "Review contracts, see proposals and invoices, and download every file shared with you." },
      { property: "og:title", content: "Documents · Client Portal" },
      { property: "og:description", content: "Review contracts, see proposals and invoices, and download every file shared with you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="client-theme min-h-screen overflow-x-hidden">
      <ClientSidebar active="documents" />
      <ClientMobileBar active="documents" />
      <QuickDock storageKey="client-todo" />
      <main className="mx-auto max-w-[1440px] px-4 pb-32 pt-4 sm:px-6 sm:pt-6 md:pb-16 md:pl-[124px] md:pr-8 md:pt-8">
        <DocumentsPage freelancer={clientUser.freelancer} top={<ClientTopPill freelancer={clientUser.freelancer} />} />
      </main>
    </div>
  );
}
