import { createFileRoute, redirect } from "@tanstack/react-router";

// chats is now a sheet on Home; keep old links working.
export const Route = createFileRoute("/chats")({
  beforeLoad: () => { throw redirect({ to: "/", search: { sheet: "chats" }, replace: true }); },
});
