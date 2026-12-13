# Workspace backend

Run `bun run db:migrate` in `client` before deploying this version. Use DATABASE_URL_MIGRATE only for migrations, with the direct Neon owner connection. The running app uses DATABASE_URL with the pooled app_user role. Both URLs must target the same Neon branch and database. Keep owner credentials out of the Vercel runtime.

The app uses NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for auth and Realtime Broadcast. Allow public broadcast channels for live refresh signals. Each conversation gets a random topic. No message content or client identifier is broadcast. The browser rechecks Neon on notifications, reconnect and visibility changes, with periodic checks if notifications are missed. The active chat loads 50 messages at a time. The inbox refreshes every 15 seconds while visible. Pinning and read position belong to each studio user.

## Access and data

Owners have access to all shared records. Team section defaults and overrides control leads, chats, documents, money and meetings (Clients). Documents includes invoices and receipts. Recording payment with a receipt requires Money and Documents. Personal profiles, support tickets, connection labels and automation preferences belong to individual accounts. Connection labels do not perform OAuth. Subscription changes and external payment processing are outside this storage layer.

For a portal document, choose the recipient explicitly during creation. Drafts and cancelled documents remain private. Approved devices need Documents for agreements, Payments for invoices and receipts, and Messages for chat. Portal signatures record the entered name and server time against an approved device session. The studio confirms payments manually.

The dashboard loads permitted records on entry. Subsequent saves send only changed records. A batch with a stale revision fails atomically. If the save warning appears, preserve any unsaved text before reloading. Only chat refreshes live. Existing local records remain in the original browser. Demo routes retain local data.

## Private chat uploads

Set SUPABASE_SECRET_KEY in client/.env.local and in the server environment on Vercel. Use the secret key for the same Supabase project as NEXT_PUBLIC_SUPABASE_URL. Never prefix the secret with NEXT_PUBLIC_. Restart the development server or redeploy after adding it. Apply migration 0011_chat_attachments before using uploads.

The first authorized upload creates the private quicklee-chat bucket with a 25,000,000 byte limit. The project's global upload limit must also allow that size. Do not grant public or authenticated users general access to this bucket. Both the studio Chats section and the approved device Messages permission are enforced when issuing uploads, posting attachments and opening them. Object names are opaque. Supabase receives uploads directly from the browser. Preview links expire in five minutes and download links expire in one minute. Already-issued links can remain usable until expiry.

The composer accepts up to ten files per send. Files are separate messages. Browser-supported image and video formats preview inline. Other formats are downloaded. No transcoding or malware scanning is provided. Deleting an individual message attempts to remove the object. Interrupted uploads, failed removals and deleted clients can leave unlinked objects in the private bucket.

## Project files (Cloudflare R2)

Apply migration 0019_project_files before using project files. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET in client/.env.local and in the server environment on Vercel. Never prefix them with NEXT_PUBLIC_. Use an R2 API token with Object Read & Write on that bucket only. Keep the bucket private: no public access and no custom domain. The bucket's CORS policy must allow PUT and GET from the site's origins (the Vercel URL, any custom domain and http://localhost:3000) with the Content-Type header. Without CORS, uploads fail in the browser.

Browsers upload and download directly to R2 through signed links. Upload links expire in 15 minutes and download links in 5 minutes. Files are up to 500 MB each. After an upload, the server checks the object's size before saving the file to the project. Object keys are derived from the uploader, project, file id, name and size, so a browser cannot attach another object. Files are encrypted at rest by R2 but are not end-to-end encrypted like chat. No malware scanning is provided.

Everyone who can see a project can list, upload and download its files and change who sees each one. Removing a file takes its uploader or someone who can edit the project. Only someone who can edit the project can hide or show it in the client portal. A new file is private. "Shared" lets the client download it. "Ask to approve" lets the client approve it or ask for changes with a note, once. The studio sees the answer on the file and in the client's updates, and can send the file again. The client needs the Projects permission. A project hidden from the portal disappears from the client's view, files included.

Removed files, and the files of a deleted project, go into a trash table. The server deletes them from R2 right after the change. If a deletion fails, the object stays in the bucket without any database row pointing to it.

## Verification

Run `bun run test` and `bun run drizzle-kit check`. To include the database security suite, set DATABASE_URL_TEST in the shell to the app_user URL of a migrated disposable branch. The suite inserts test data. Use two browsers to check chat delivery, retry after disconnect, document access, and immediate denial of new requests after device revocation. Measure latency on the deployed host with Neon and the server functions in nearby regions.
