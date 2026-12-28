# Zoom Marketplace listing for Quicklee

Copy each part into marketplace.zoom.us → Develop → Build App → Quicklee. The headings follow Zoom's sections; if Zoom names a field differently, use the closest one.

---

## 1. Basic information

**App name:** Quicklee

**Short description (up to 150 characters):**
Book client meetings in Quicklee and get a Zoom link automatically. Made for freelancers and small studios.

**Long description:**

Quicklee is a workspace for freelancers and small studios. Clients, projects, proposals, invoices, payments and meetings all live in one place.

With the Zoom app connected, booking a client meeting in Quicklee creates the Zoom meeting for you:

- Pick the client, date, time and length, choose Zoom, and tap Book meeting. Quicklee creates a Zoom meeting on your account and saves the join link with the meeting.
- Your client sees the meeting with a Join button in their Quicklee client portal. If Google Calendar is also connected, they get a calendar invite with the Zoom link too.
- Cancel the meeting in Quicklee and the Zoom meeting is deleted as well.

Quicklee only creates and deletes the meetings you book through Quicklee. It never joins, records or reads your meetings, contacts or chats.

**Category:** Productivity (or: Scheduling / Business)

**Company name:** Quicklee

**Developer contact name:** your name

**Developer contact email:** support@quicklee.pro

---

## 2. Links

| Field | Value |
|---|---|
| Home page | https://www.quicklee.pro |
| OAuth redirect URL | https://www.quicklee.pro/api/connect/zoom/callback |
| OAuth allow list | https://www.quicklee.pro/api/connect/zoom/callback |
| Documentation (add, use, remove) | https://www.quicklee.pro/help/zoom |
| Privacy policy | https://www.quicklee.pro/privacy |
| Terms of use | https://www.quicklee.pro/terms |
| Support | https://www.quicklee.pro/contact (email: support@quicklee.pro) |
| Deauthorization notification endpoint | https://www.quicklee.pro/api/zoom/webhook |

**For the deauthorization address:**
1. In the Zoom app, open **Features → Access** (or **Feature → Event subscriptions**) and copy the **Secret Token**.
2. In Vercel → Settings → Environment Variables, add `ZOOM_WEBHOOK_SECRET` with that Secret Token, then tell me so I can redeploy. Don't paste it in chat.
3. After the redeploy, paste the address above into Zoom and click **Validate**. Quicklee answers Zoom's check on its own.
4. Subscribe to the event **App Deauthorized** (`app_deauthorized`) at the same address.

---

## 3. Scopes and why each is needed

Zoom asks for a reason per scope. Paste these:

- **user:read:user** — We read the connected user's email to show which Zoom account is connected in Quicklee's Settings → Connections, and their Zoom user ID so we can delete their data when they remove the app.
- **meeting:write:meeting** — When the user books a meeting with a client in Quicklee and picks Zoom, we create that meeting on their Zoom account and save the join link with the meeting.
- **meeting:delete:meeting** — When the user cancels a Quicklee meeting, we delete the Zoom meeting Quicklee created for it.

---

## 4. Security and data (Zoom's questionnaire)

- **What Zoom data do you store?** The OAuth access and refresh tokens, the connected account's email and Zoom user ID, and for each meeting the user booked, its Zoom meeting ID and join link.
- **How is it protected?** Tokens are encrypted with AES-GCM before they are stored, in a Postgres database (Neon, Singapore) that only Quicklee's servers can reach, with row-level security so each user only reaches their own row. All traffic uses HTTPS (HSTS).
- **Who can see it?** Only the user who connected Zoom. Their clients only see the join link for meetings booked with them.
- **What happens when a user removes the app?** In Quicklee (Settings → Connections → Zoom → Manage → Disconnect), we revoke the token with Zoom and delete it. In Zoom's Marketplace, Zoom calls our deauthorization endpoint and we delete that user's tokens straight away.
- **Do you share Zoom data with third parties?** No.
- **Do you use Zoom data to train AI?** No.

---

## 5. Notes for Zoom's reviewer

Copy this into the "Test instructions" or "Notes for reviewer" box:

> Quicklee is a web app for freelancers to manage clients and meetings.
>
> Test account: log in at https://www.quicklee.pro/login with
> Email: [make a test account and put its email here]
> Password: [its password]
>
> Steps:
> 1. Sign in, open the profile menu (top right) → Settings → Connections.
> 2. Next to Zoom, tap Connect and allow Quicklee.
> 3. Open Meetings from the quick dock at the bottom → Schedule a meeting.
> 4. Pick the client "Test Client", any time tomorrow, choose Zoom, tap Book meeting. A Zoom meeting is created on your account, and its link shows on the meeting.
> 5. Tap Cancel on that meeting: the Zoom meeting is deleted.
> 6. Settings → Connections → Zoom → Manage → Disconnect removes the app.
>
> Full guide: https://www.quicklee.pro/help/zoom

**Before you submit, make the test account:** sign up a fresh Quicklee account (not your own), add one client called "Test Client" with any email you can read, and put the login in the note above. Don't share your own account.

---

## 6. Things Zoom usually asks for as well

- **App icon:** a square logo, at least 160×160 PNG. Use the Quicklee logo.
- **Screenshots:** 1 to 6 at 1280×720 or bigger. Good ones are Settings → Connections with Zoom connected, the Schedule a meeting form with Zoom picked, and a booked meeting with its Zoom link.
- **Demo video:** a 1 to 2 minute screen recording of steps 1 to 6 above. An unlisted YouTube link works.
- **Production credentials:** switch the app to **Production**, then put the Production Client ID and Client Secret into Vercel (`ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`) and ask me to redeploy.
