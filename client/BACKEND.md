# Workspace backend

Run `bun run db:migrate` in `client` before deploying this version. Use DATABASE_URL_MIGRATE only for migrations, with the direct Neon owner connection. The running app uses DATABASE_URL with the pooled app_user role. Both URLs must target the same Neon branch and database. Keep owner credentials out of the Vercel runtime.

The app uses NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for auth and Realtime Broadcast. Allow public broadcast channels for live refresh signals. Each conversation gets a random topic. No message content or client identifier is broadcast. The browser rechecks Neon on notifications, reconnect and visibility changes, with periodic checks if notifications are missed. The active chat loads 50 messages at a time. The inbox refreshes every 15 seconds while visible. Pinning and read position belong to each studio user.

## Access and data

Owners have access to all shared records. Team section defaults and overrides control leads, chats, documents, money and meetings (Clients). Documents includes invoices and receipts. Recording payment with a receipt requires Money and Documents. Personal profiles, support tickets, connection labels and automation preferences belong to individual accounts. Connection labels do not perform OAuth. Quicklee plan purchases live in app.billing (migration 0023_billing; see CLAUDE.md).

For a portal document, choose the recipient explicitly during creation. Drafts and cancelled documents remain private. Approved devices need Documents for agreements, Payments for invoices and receipts, and Messages for chat. Portal signatures record the entered name and server time against an approved device session. The studio confirms payments manually.

The dashboard loads permitted records on entry. Subsequent saves send only changed records. A batch with a stale revision fails atomically. If the save warning appears, preserve any unsaved text before reloading. The studio also refreshes documents, payment records, numbering counters, payment methods, leads and reviews. Approved devices refresh documents and permitted payment methods. Personal tasks from the dock and Lee share the member’s private profile. Editing a legacy browser task list for the first time saves it to that profile. Demo routes retain local data.

Publishing a document makes it available in the selected client’s portal. Once the record saves, a studio member with link access can copy a link or open an email or WhatsApp draft. The sender reviews and sends the message in that app. Links require an active client link and the corresponding portal permission. Approval of a new browser preserves the document destination. Resetting the portal link invalidates previously shared URLs.

## Support inbox

Settings → Support and Admin → Queries share the same Neon database. A working pooled `DATABASE_URL` under the restricted `app_user` role and migration `0027_support` are required in each running environment. A migration connection alone cannot serve requests. The admin account must also be in `app.founders`. The public demo always keeps its example requests in the browser.

A signed-in member submits a request through `POST /api/support`. The database saves the ticket and optional attachment together. The receipt appears after that transaction commits. Members can review old unsent requests in the same browser under their own account before choosing to send them. Browser drafts are never automatically forwarded. Email opens a separate mail client and does not create an in-app ticket.

Queries shows the sender, workspace, issue and conversation. A public reply moves the request to Waiting, a member reply returns it to Open, and private notes stay in the founder inbox. Both visible inboxes refresh every 15 seconds and on focus. To check delivery, compare the receipt ID with the selected conversation in Admin → Queries. The signed-in member and founders can download the attachment. Deleting a resolved query removes its file and thread.

## Private chat uploads

Set SUPABASE_SECRET_KEY in client/.env.local and in the server environment on Vercel. Use the secret key for the same Supabase project as NEXT_PUBLIC_SUPABASE_URL. Never prefix the secret with NEXT_PUBLIC_. Restart the development server or redeploy after adding it. Apply migration 0011_chat_attachments before using uploads.

The first authorized upload creates the private quicklee-chat bucket with a 25,000,000 byte limit. The project's global upload limit must also allow that size. Do not grant public or authenticated users general access to this bucket. Both the studio Chats section and the approved device Messages permission are enforced when issuing uploads, posting attachments and opening them. Object names are opaque. Supabase receives uploads directly from the browser. Preview links expire in five minutes and download links expire in one minute. Already-issued links can remain usable until expiry.

The composer accepts up to ten files per send. Files are separate messages. Browser-supported image and video formats preview inline. Other formats are downloaded. No transcoding or malware scanning is provided. Deleting an individual message attempts to remove the object. Interrupted uploads, failed removals and deleted clients can leave unlinked objects in the private bucket.

## Project files (Supabase Storage)

Apply migrations 0019_project_files and 0020_storage_usage before using project files. They use the same SUPABASE_SECRET_KEY as chat uploads (see above). The first authorized upload creates the private quicklee-projects bucket with a 50 MB file limit, the most the Supabase free plan allows. The free plan also caps the whole Supabase project at 1 GB of storage, chat attachments included. Do not make the bucket public.

Browsers upload and download directly to Supabase through signed links. Download links expire in 5 minutes. After an upload, the server checks the object's size before saving the file to the project. Object keys are derived from the uploader, project, file id, name and size, so a browser cannot attach another object. Unlike chat, project files are not end-to-end encrypted. No malware scanning is provided.

Everyone who can see a project can list, upload and download its files and change who sees each one. Removing a file takes its uploader or someone who can edit the project. Only someone who can edit the project can hide or show it in the client portal. A new file is private. "Shared" lets the client download it. "Ask to approve" lets the client approve it or ask for changes with a note, once. The studio sees the answer on the file and in the client's updates, and can send the file again. The client needs the Projects permission. A project hidden from the portal disappears from the client's view, files included.

Removed files, and the files of a deleted project, go into a trash table. The server deletes them from storage right after the change. If a deletion fails, the object stays in the bucket without any database row pointing to it.

The Storage meters in Settings → Plan & billing and in a project's Files tab show the workspace's project files and chat attachments (app.plan_usage). Uploads that don't fit in the plan are refused (drizzle/0030_plan_limits.sql).

## Local agency checks

From `client`, run `bun run test:db:local` to apply the SQL migrations to an in-memory PostgreSQL database and exercise the security suite as `app_user`. The local adapter replaces the Neon HTTP transport for this test process only.

With Chrome installed, start `bun run dev` and run `bun run test:agency http://127.0.0.1:3000` in another terminal. Use the actual loopback port if different. The suite uses fresh browser contexts and demo records. It covers all document generators, a payment report and receipt, statement export, proposal acceptance, a meeting, tasks, calculator, a quick payment request, lead conversion to a proposal and client and project creation. The invoice and proposal flows also run at mobile width.

## Verification

Run `bun run test` and `bun run drizzle-kit check`. To include the database security suite, set DATABASE_URL_TEST in the shell to the app_user URL of a migrated disposable branch. The suite inserts test data. Use two browsers to check chat delivery, retry after disconnect, document access, and immediate denial of new requests after device revocation. Measure latency on the deployed host with Neon and the server functions in nearby regions.
