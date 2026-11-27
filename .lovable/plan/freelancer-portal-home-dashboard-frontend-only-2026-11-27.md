# Freelancer Portal — Home dashboard (frontend only)

Scope: only the freelancer Home screen (PRD F1), with sample data. No backend, no other pages yet. Client portal stays a separate project; this one is named and structured as the **Freelancer Portal** so the two can be joined later.

## Layout (from your sketch)

```text
+-------------------+                                   +--------------+
|  Welcome / Goal   |                                   | Search  + New |
|  glass card       |                                   | Bell  Me pill |
+-------------------+                                   +--------------+
|  [Active clients] [Collected] [Outstanding] [Open leads]   (stat tiles) |
+--+                                                                    |
|H |  Monthly goal  Rs 85,000 / 1,20,000  [=====-----]                  |
|S |                                                                    |
|M |  Needs your action (stacked cards)  |  Recent notifications        |
|C |                                                                    |
|D |  Active projects: name · client · progress · due date              |
|$ |                                                       +-------+    |
|  |                                                       |mascot |    |
|Me|                                                       +-------+    |
+--+                                                                    
```

- Floating glass sidebar on the left: Home, Sales, Marketing, Clients, Documents, Money, profile at the bottom (only Home is active; others show "coming soon").
- Top-left large rounded glass card: greeting ("Good morning, …"), today's date, monthly goal ring/progress.
- Top-right glass pill: search, + New, notifications bell, profile.
- Bottom-right floating mascot pill (the green smiley) as a helper button with a gentle idle bounce.

## Home content (from PRD)

1. Four stat tiles in the Kairo style: big numbers with soft gradient fills — Active clients (6), Collected this month (Rs 42,000), Outstanding (Rs 85,000, 2 overdue), Open leads (9). Each in a distinct soft tint (mint, lime, peach, rose) on white.
2. Monthly goal bar — collected vs goal; "Revenue" = collected only, unpaid shown separately.
3. Needs your action — stacked notification cards like your reference (title, meta line, "Remind me later" + green "Mark as done"); dismissing animates the next card up. Items: Invoice 014 5 days late, 2 revision requests, Follow up Ravi today.
4. Recent notifications — Asha accepted proposal, payment received, contract viewed.
5. Active projects — folder-style glass cards (Kintsugi/Cloudspace style) with client, progress bar, due date, revisions used.
6. Empty, loading and error states for each list, as the PRD requires.

## Look and feel

- White + soft green theme, frosted glass panels, thin luminous green-tinted borders like your sketch, soft long shadows, large radii.
- SF Pro Display font stack (system font on Apple devices, close fallback elsewhere), Apple-like type scale and generous 8pt spacing.
- Subtle motion: staggered fade-up on load, count-up numbers, hover lift on cards, smooth sidebar highlight.
- Your uploaded icons (home, sidebar, user) used in the sidebar and header.
- Works on phone: sidebar becomes a floating bottom bar (like your Dubai/Tokyo reference).

## Technical details

- Route `/` renders the Home dashboard; app shell (sidebar, top pill, mascot) lives in shared components so later sections reuse it.
- Sample data in one typed module, ready to swap for real data later.
- Design tokens (oklch greens, glass, shadows) in `src/styles.css`; `framer-motion` for animation.
- Icons uploaded as hosted assets; mascot cropped from your sketch until you send the file.
