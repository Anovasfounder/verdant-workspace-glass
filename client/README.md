# Verdant Workspace Glass

hey iam uploading detailed PRD of my SaaS idea.

I am working as a developer here, and my role is for the freelancer portal. I will be working on the freelancer portal. My other guy would be working on the client portal in the same workspace, but he would be creating another project inside the level. Later on, we will connect the code with each other.

Make sure to be friendly with that other workspace. He will be creating after some time here with the client portal named, and you have to work upon the freelancer portal name.

Read the detailed PRD, and my design taste is really unique. In terms of work, we are not going to do all the chunks together. We will go section-wise. First of all, we will work upon the frontend very precisely. I will provide you with the design, rough sketch, and references. With the help of the rough sketch, you will get to know what the placements are and where to place the components inside the panel. You will also get to know what my design taste is from the uploaded references.

Apart from that, I will also upload icons too, so use them, and I will provide you the necessary details. For the components inside the home and all, make sure to read the PRD very well to know what could be added inside that panel.

First of all, we will start from the home section. We will include the dashboard and relevant things. As soon as in the PRD, as shown in the rough sketch, you will get to know a lot more about it. Do it, and then start doing the frontend part of the freelancer page, specifically the home page. Don't do any other stuff, just do the home part abhi ke liye. I highly prioritize the references which I have added just now because my taste in design is minimalistic, glassmorphism-based, Apple. Design system inspired also, pay attention to the typography and spacing. Make sure to make it perfect, and it must not pop out. Our theme is a slightly greenies and white theme. And my main objective is that I want to offer simplicity with uniqueness, simplicity inspired by Apple, but premiumness in their glassmorphism concept must be added here. Plus, that should be interactive as well as animated, and should be perfect in typography and indent spacing. The font should be SF Pro Display font. I want just a pure blessing and a premium vibe. And make sure to go through each and every image. Don't forget to even skip any of them, because I want this combination of all the vibrant colors, as well as the simplicity, as well as the Apple premiumness inside the one dashboard. I want everything there.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://verdant-workspace-glass.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/589c943c-5ce4-4b47-a1ea-54d7a60ca069).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

From the repository root, run:

```sh
cd client
bun install --frozen-lockfile
bun run dev
```

Run `bun run test` for the test suite. Run `bun run build` and `bun run start` for the production app. Set the deployment root directory to `client` and select the Next.js framework preset.

## Supabase Auth

1. Copy `.env.example` to `.env.local` in `client`. Set the Supabase project URL and publishable key from your project's Connect dialog. Set `QUICKLEE_SITE_URL` to this app's public origin in each environment.
2. Enable the Email provider in Supabase Auth. Under URL Configuration, set the Site URL and add `/auth/callback?flow=confirm` and `/auth/callback?flow=recovery` as full redirect URLs for each app origin, such as `http://localhost:3000/auth/callback?flow=confirm`.
3. The default confirmation and recovery templates use PKCE. Open those email links in the browser that requested them. To support links opened on another device, use the following Supabase email template links and configure mail delivery for your users.

   ```text
   Confirm signup   {{ .RedirectTo }}&token_hash={{ .TokenHash }}
   Reset password   {{ .RedirectTo }}&token_hash={{ .TokenHash }}
   ```

4. For Google sign-in, enable the Google provider in Supabase, allow `<app-origin>/auth/callback?flow=oauth`, and set `QUICKLEE_GOOGLE_AUTH=true` in the app. Google users without a Quicklee workspace choose an account type and complete workspace setup after signing in.

Email signup supports freelancer and agency workspaces. Client sign-in uses the same login form. To provision an account for the sample client portal, create or update the user's Supabase Auth record through a trusted admin operation and set `app_metadata.quicklee_client_id` to `asha` and `app_metadata.quicklee_company` to the company name. The Supabase publishable key is sufficient for running the app.

Workspace and client content is still sample data and browser-local edits. Authenticated browser storage starts separately for each Supabase account. Existing browser demo records have no verified owner and are left under their original keys. Shared workspace membership, team invitations, and per-client production data require a data backend.
