# Quicklee

A portal for freelancers and agencies: leads, clients, projects, documents and money, with a
client-facing portal.

**Live:** https://www.quicklee.pro

## Run it locally

```bash
cd client
bun install
cp .env.example .env.local   # fill in the values
bun run dev
```

Tests: `bun run test`. Every push to `main` deploys to Vercel (root directory `client/`).

See `PROJECT_GUIDE.md` for what each page and component does, and `CLAUDE.md` for the database and auth setup.

## Supabase Auth

1. Copy `.env.example` to `.env.local` in `client`. Set the Supabase project URL and publishable key from your project's Connect dialog. Set `QUICKLEE_SITE_URL` to this app's public origin in each environment.
2. Enable the Email provider in Supabase Auth. Under URL Configuration, set the Site URL and add `/auth/callback?flow=confirm` and `/auth/callback?flow=recovery` as full redirect URLs for each app origin, such as `http://localhost:3000/auth/callback?flow=confirm`.
3. Password reset links work on any device with the default template (`emailClient` in `src/lib/supabase.ts`, then `/reset-password/link`); put `{{ .Token }}` in the template too, since the screen also takes the 6-digit code. The default confirmation template uses PKCE: open that link in the browser that signed up. To support confirmation links on another device, and to stop mail scanners from using up links, use the following Supabase email template links and configure mail delivery for your users.

   ```text
   Confirm signup   {{ .RedirectTo }}&token_hash={{ .TokenHash }}
   Reset password   {{ .RedirectTo }}&token_hash={{ .TokenHash }}
   ```

4. For Google sign-in, enable the Google provider in Supabase, allow `<app-origin>/auth/callback?flow=oauth`, and set `QUICKLEE_GOOGLE_AUTH=true` in the app. Google users without a Quicklee workspace choose an account type and complete workspace setup after signing in.

Email signup supports freelancer and agency workspaces. Client sign-in uses the same login form. To provision an account for the sample client portal, create or update the user's Supabase Auth record through a trusted admin operation and set `app_metadata.quicklee_client_id` to `asha` and `app_metadata.quicklee_company` to the company name. The Supabase publishable key is sufficient for running the app.

