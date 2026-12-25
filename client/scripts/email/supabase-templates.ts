// Writes the sign-in email templates for Supabase (emails/supabase/*.html) from the shared design.
// Run: bun scripts/email/supabase-templates.ts, then paste each file into Supabase → Authentication → Emails → Templates.
import { writeFileSync } from "node:fs";
import { button, codeBlock, mailPage, orLine } from "../../src/server/mail-design";

const T = "{{ .Token }}", URL = "{{ .ConfirmationURL }}";
const files: Record<string, string> = {
  "confirm-signup.html": mailPage({
    title: "Your Quicklee code", preheader: "Your code to finish signing up. It works for 1 hour.",
    hero: "code", heroAlt: "Your Quicklee code", eyebrow: "Almost there", heading: ["One code and ", "you're in", ""],
    intro: "Type this code on the sign-up screen to confirm your email. Your workspace is ready the moment you do.",
    body: codeBlock(T), note: "Quicklee will never ask you for this code by phone, chat or email.",
    why: "You got this because someone signed up for Quicklee with this email. Not you? Ignore it and nothing happens.",
  }),
  "reset-password.html": mailPage({
    title: "Reset your Quicklee password", preheader: "Your code to reset your password. It works for 1 hour.",
    hero: "code", heroAlt: "Your Quicklee code", eyebrow: "Password reset", heading: ["Let's get you ", "back in", ""],
    intro: "Type this code on the reset screen, or tap the button to choose a new password.",
    body: codeBlock(T) + orLine + button(URL, "Choose a new password"),
    note: "Didn't ask for this? Ignore it. Your password stays the same.",
    why: "You got this because a password reset was asked for on your Quicklee account.",
  }),
  "magic-link.html": mailPage({
    title: "Your Quicklee sign-in code", preheader: "Your sign-in code. It works once, for 1 hour.",
    hero: "code", heroAlt: "Your Quicklee code", eyebrow: "Sign in", heading: ["Here's your ", "sign-in", " code"],
    intro: "Type it on the sign-in screen, or tap the button to go straight in.",
    body: codeBlock(T, "Sign-in code") + orLine + button(URL, "Sign in to Quicklee"),
    note: "It works once. Quicklee will never ask you for this code.",
    why: "You got this because someone asked to sign in to Quicklee with this email. Not you? Ignore it.",
  }),
  "change-email.html": mailPage({
    title: "Confirm your new email", preheader: "Confirm the new email for your Quicklee account.",
    hero: "code", heroAlt: "Your Quicklee code", eyebrow: "Email change", heading: ["Confirm your ", "new email", ""],
    intro: 'Type this code in Quicklee to move your account to <strong style="color:#0B1A12;">{{ .NewEmail }}</strong>.',
    body: codeBlock(T), note: "Didn't ask for this? Ignore this email and your account stays as it is.",
    why: "You got this because an email change was asked for on your Quicklee account.",
  }),
};
for (const [name, html] of Object.entries(files)) writeFileSync(`emails/supabase/${name}`, html);
console.log("written", Object.keys(files).length);
