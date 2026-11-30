import { createFileRoute, redirect } from "@tanstack/react-router";

// money is now a sheet on Home; keep old links working.
export const Route = createFileRoute("/money")({
  beforeLoad: () => { throw redirect({ to: "/", search: { sheet: "money" }, replace: true }); },
});
