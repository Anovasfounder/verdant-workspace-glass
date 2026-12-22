export const supportEmail =
  process.env["NEXT_PUBLIC_SUPPORT_EMAIL"]?.trim() || "contact@quicklee.pro";

export const issues = {
  "Account & access": [
    "Sign-in or verification",
    "Password reset",
    "Profile or email",
    "Locked account",
    "Close my account",
  ],
  Billing: [
    "Plans and renewals",
    "Upgrade or downgrade",
    "Failed or duplicate charge",
    "Tax invoice or GST",
    "Refund or cancellation",
  ],
  "Clients & leads": [
    "Lead pipeline",
    "Client details",
    "Invites",
    "Client portal access",
    "Permissions",
  ],
  Projects: [
    "Stages and tasks",
    "Deadlines",
    "Approvals and revisions",
    "File uploads or downloads",
    "Archive or restore",
  ],
  Documents: [
    "Proposal",
    "Contract or NDA",
    "Invoice",
    "Receipt",
    "Signing",
    "Sharing or export",
  ],
  Payments: [
    "Payment link",
    "Payment method",
    "Missing payment",
    "Payment status",
    "Reminders",
    "Reports",
  ],
  "Meetings & messages": [
    "Scheduling",
    "Meeting links",
    "Calendar invites",
    "Chat",
    "Attachments",
    "Notifications",
  ],
  Connections: [
    "Connect an app",
    "Sync or reconnect",
    "Disconnect an app",
    "Automation",
  ],
  "Workspace & team": [
    "Member invites",
    "Roles or access",
    "Branding",
    "Display and accessibility",
    "Storage",
    "Workspace settings",
  ],
  "Marketing & tools": [
    "Public page",
    "Reviews",
    "Lee assistant",
    "Tools and templates",
  ],
  "Privacy & security": [
    "Suspicious activity",
    "Data access",
    "Data export or deletion",
    "Report abuse",
  ],
  "Something broke": [
    "Page will not load",
    "Unexpected error",
    "Missing changes",
    "Slow performance",
    "Layout problem",
  ],
  "Feature idea": ["New feature", "Improve a feature", "New integration"],
  Other: [
    "Getting started",
    "How to use Quicklee",
    "Feedback",
    "Something else",
  ],
};
export type SupportTopic = keyof typeof issues;
export const supportTopics = Object.keys(issues) as SupportTopic[];
export const choices = (topic: SupportTopic) => [
  ...new Set([...issues[topic], "Something else"]),
];
export const maxAttachment = 3 * 1024 * 1024;
export const attachmentTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];
export type SupportAttachment = { id: string; name: string; size: number };
export function fileError(file: File) {
  if (!file.size || file.size > maxAttachment)
    return "Choose a non-empty file up to 3 MB.";
  if (!attachmentTypes.includes(file.type))
    return "Choose a PNG, JPG, WebP or PDF.";
  return "";
}
