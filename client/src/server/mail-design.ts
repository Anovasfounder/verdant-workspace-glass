// Quicklee's own emails, one design: the sign-in emails Supabase sends (emails/supabase, written by
// scripts/email/supabase-templates.ts), the welcome email and the thank-you after a plan payment
// (src/server/brand-mail.ts). Mail apps drop <style> and web fonts, so everything is tables with
// inline styles. Pictures live in public/email (heroes drawn by scripts/email/heroes.cjs).
// Words passed in are escaped unless they are marked trusted (our own fixed HTML).

export const SITE = "https://www.quicklee.pro";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SF Mono',SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";
const INK = "#0B1A12", BODY = "#41544A", SOFT = "#6B7C72", FAINT = "#8A9A90", GREEN = "#0E9F6E";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export type MailPage = {
  title: string; preheader: string;
  hero: "code" | "welcome" | "thanks"; heroAlt: string;
  eyebrow: string;
  /** The heading, with one part in green: [before, green, after]. */
  heading: [string, string, string];
  intro: string; // trusted HTML
  body: string; // trusted HTML
  note?: string; // trusted HTML
  why: string;
};

export function mailPage(m: MailPage): string {
  const [h1, h2, h3] = m.heading.map(esc);
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(m.title)}</title>
</head>
<body style="margin:0;padding:0;background:#F2F6EF;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(m.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F2F6EF;">
<tr><td align="center" style="padding:28px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
    <tr><td style="background:#FFFFFF;border-radius:28px;overflow:hidden;border:1px solid #E4EBE0;box-shadow:0 24px 48px -24px rgba(11,40,24,0.25);">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:0;line-height:0;font-size:0;">
          <img src="${SITE}/email/hero-${m.hero}.jpg" width="520" alt="${esc(m.heroAlt)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:28px 28px 0 0;">
        </td></tr>
        <tr><td align="center" style="padding:30px 32px 6px;font-family:${FONT};color:${INK};">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 14px;"><tr>
            <td style="background:#EEFBF3;border:1px solid #CDEFDB;border-radius:999px;padding:5px 12px;font-size:11px;line-height:1;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#0E7A55;">&#9679;&nbsp; ${esc(m.eyebrow)}</td>
          </tr></table>
          <h1 style="margin:0 0 12px;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-0.6px;color:${INK};">${h1}<span style="color:${GREEN};">${h2}</span>${h3}</h1>
          <p style="margin:0 auto 26px;max-width:400px;font-size:16px;line-height:1.6;color:${BODY};">${m.intro}</p>
        </td></tr>
        <tr><td style="padding:0 32px;font-family:${FONT};color:${INK};">
          ${m.body}
          ${m.note ? `<p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:${SOFT};text-align:center;">${m.note}</p>` : ""}
        </td></tr>
        <tr><td style="padding:0 32px 28px;font-family:${FONT};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #E7ECE3;"><tr><td align="center" style="padding-top:18px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="vertical-align:middle;padding-right:10px;line-height:0;"><img src="${SITE}/email/lee-56.png" width="30" height="27" alt="" style="display:block;width:30px;height:27px;border:0;"></td>
              <td style="vertical-align:middle;font-size:13px;line-height:1.4;color:${SOFT};"><strong style="color:${INK};">Lee</strong> &middot; your assistant at Quicklee</td>
            </tr></table>
          </td></tr></table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:26px 24px 0;font-family:${FONT};">
      <a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/quicklee-logo.png" width="96" height="26" alt="Quicklee" style="display:block;margin:0 auto 14px;width:96px;height:26px;border:0;"></a>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.5;">
        <a href="${SITE}/contact" style="color:${BODY};text-decoration:none;font-weight:600;">Help</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${SITE}/privacy" style="color:${BODY};text-decoration:none;font-weight:600;">Privacy</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${SITE}/terms" style="color:${BODY};text-decoration:none;font-weight:600;">Terms</a>
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:${FAINT};">${esc(m.why)}<br>Made for people who work for themselves.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}

/** The code box. `token` is trusted (a template tag such as {{ .Token }}). */
export const codeBlock = (token: string, label = "Your code") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
            <tr><td align="center" style="background:${INK};border-radius:20px;padding:22px 12px 24px;">
              <p style="margin:0 0 12px;font-family:${FONT};font-size:11px;line-height:1;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#7CF5B0;">${esc(label)}</p>
              <p style="margin:0;font-family:${MONO};font-size:40px;line-height:1.1;font-weight:700;letter-spacing:10px;color:#E2FF7A;padding-left:10px;">${token}</p>
              <p style="margin:12px 0 0;font-family:${FONT};font-size:12px;line-height:1;color:#8FA89A;">Works for 1 hour</p>
            </td></tr>
          </table>`;

/** A lime pill button. `href` is trusted (our own link or a template tag). */
export const button = (href: string, text: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
            <tr><td align="center">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td align="center" style="background:#E2FF7A;border-radius:999px;border:1px solid #C9EE55;box-shadow:0 8px 20px -10px rgba(14,159,110,0.6);">
                  <a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:15px;font-weight:700;color:${INK};text-decoration:none;border-radius:999px;">${esc(text)} &rarr;</a>
                </td>
              </tr></table>
            </td></tr>
          </table>`;

export const orLine = `<p style="margin:0 0 16px;text-align:center;font-family:${FONT};font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#9AA9A0;">or</p>`;

/** The welcome tour: numbered steps with an icon each. */
export function tour(steps: { icon: string; title: string; text: string; href: string }[]) {
  const rows = steps.map((s, i) => `<tr><td style="padding:0 0 10px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7FAF5;border:1px solid #E7EEE3;border-radius:18px;">
                <tr>
                  <td width="56" style="padding:14px 0 14px 14px;vertical-align:top;line-height:0;">
                    <img src="${SITE}/email/icon-${s.icon}.png" width="42" height="42" alt="" style="display:block;width:42px;height:42px;border:0;">
                  </td>
                  <td style="padding:14px 14px 14px 12px;vertical-align:top;font-family:${FONT};">
                    <p style="margin:0 0 3px;font-size:11px;line-height:1;font-weight:700;letter-spacing:1px;color:${GREEN};">STEP ${i + 1}</p>
                    <p style="margin:0 0 4px;font-size:15px;line-height:1.35;font-weight:700;color:${INK};">${esc(s.title)}</p>
                    <p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:${BODY};">${esc(s.text)}</p>
                    <a href="${s.href}" style="font-size:13px;font-weight:700;color:${GREEN};text-decoration:none;">Show me &rarr;</a>
                  </td>
                </tr>
              </table>
            </td></tr>`).join("\n            ");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;">
            ${rows}
          </table>`;
}

/** A small receipt-style list of label / value rows. */
export function details(rows: [string, string][]) {
  const r = rows.map(([k, v], i) => `<tr>
                <td style="padding:12px 16px;${i ? "border-top:1px solid #E7EEE3;" : ""}font-family:${FONT};font-size:14px;color:${SOFT};">${esc(k)}</td>
                <td align="right" style="padding:12px 16px;${i ? "border-top:1px solid #E7EEE3;" : ""}font-family:${FONT};font-size:14px;font-weight:700;color:${INK};">${esc(v)}</td>
              </tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:#F7FAF5;border:1px solid #E7EEE3;border-radius:18px;">${r}</table>`;
}
