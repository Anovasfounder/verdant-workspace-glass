import { createFileRoute, redirect } from "@tanstack/react-router";

// tools is now a sheet on Home; keep old links working.
export const Route = createFileRoute("/tools")({
  beforeLoad: () => { throw redirect({ to: "/", search: { sheet: "tools" }, replace: true }); },
});
