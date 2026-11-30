import { createFileRoute, redirect } from "@tanstack/react-router";

// Documents is now a sheet on the client Overview; keep old links working.
export const Route = createFileRoute("/client_/documents")({
  beforeLoad: () => { throw redirect({ to: "/client", search: { sheet: "documents" }, replace: true }); },
});
