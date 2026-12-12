export type ChatKind = "normal" | "revision" | "update" | "payment";
export interface ChatMsg { day?: string; author?: string; attachment?: import("@/lib/attachments").DisplayAttachment; id: string; from: "me" | "them"; kind: ChatKind; text: string; time: string; status?: "open" | "done"; round?: number; amount?: number; pending?: boolean; locked?: "waiting" | "broken"; sealed?: boolean }
export interface Thread { id: string; name: string; company: string; project: string; online?: boolean; pinned?: boolean; unread: number; tint: "mint" | "lime" | "peach" | "rose"; messages: ChatMsg[] }

export const kindMeta: Record<ChatKind | "all", { label: string; hint: string }> = {
  all: { label: "All", hint: "Every conversation" },
  normal: { label: "Chat", hint: "Everyday talk" },
  revision: { label: "Revisions", hint: "Change requests, tracked by round" },
  update: { label: "Updates", hint: "Milestones you share" },
  payment: { label: "Payments", hint: "Invoices and receipts" },
};

