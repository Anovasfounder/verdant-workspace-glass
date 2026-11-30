import { createFileRoute, redirect } from "@tanstack/react-router";

// leads is now a sheet on Home; keep old links working.
export const Route = createFileRoute("/leads")({
  beforeLoad: () => { throw redirect({ to: "/", search: { sheet: "leads" }, replace: true }); },
});
