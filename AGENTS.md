<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- This project is the Freelancer Portal only; the client portal is a separate project, so keep shared data shapes in `src/data/` typed and portable for later merging.
- Portal shell (sidebar, top pill, mascot) lives in `src/components/portal/Shell.tsx` so every section reuses it.
- Client portal overview lives at `/client` in this project (requested by the client-portal developer); it reuses the freelancer design tokens and shared sections, with its own shell in `src/components/portal/ClientShell.tsx`. Keep `/` (freelancer Home) untouched when working on client screens.
- Client sub-pages use flat routes like `src/routes/client_.documents.tsx` (URL /client/documents) so /client stays a leaf page; sidebar links come from `hrefs` in ClientShell.tsx.
- Freelancer pages pass `active` to Sidebar/MobileBar; routable nav items come from `hrefs` in Shell.tsx (e.g. /tools). Page wrappers use overflow-x-clip (not hidden) so the sticky top bar works.
- Freelancer "Sales" nav item routes to `/leads` (label Leads); `/chats` is its own page. Lead stage rules (`nextStage`, `pipelineValue`) live in `src/data/leads.ts` with tests in `src/test/leads.test.ts` so the logic stays portable.
