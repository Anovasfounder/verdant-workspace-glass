import { createFileRoute, redirect } from "@tanstack/react-router";

// Payments is now a sheet on the client Overview; keep old links working.
export const Route = createFileRoute("/client_/payments")({
  beforeLoad: () => { throw redirect({ to: "/client", search: { sheet: "payments" }, replace: true }); },
});
