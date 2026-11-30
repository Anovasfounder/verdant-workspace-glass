import { createFileRoute, redirect } from "@tanstack/react-router";

// clients is now a sheet on Home; keep old links working.
export const Route = createFileRoute("/clients")({
  beforeLoad: () => { throw redirect({ to: "/", search: { sheet: "clients" }, replace: true }); },
});
