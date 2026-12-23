// Client portal → Messages sheet: the client's conversation with the studio.

export type CMsgKind = "text" | "delivery" | "payment" | "revision" | "file" | "update";
export interface CMsg {
  attachment?: import("@/lib/attachments").DisplayAttachment;
  id: string; from: "me" | "them"; kind: CMsgKind; text: string; time: string; day: string;
  title?: string; amount?: number; invoice?: string; round?: number; status?: "requested" | "in progress" | "done"; meta?: string; pending?: boolean; locked?: "waiting" | "broken"; sealed?: boolean;
}

export const quickReplies = ["Looks great! ✅", "When is launch?", "Can we talk today?", "Please call me"];

