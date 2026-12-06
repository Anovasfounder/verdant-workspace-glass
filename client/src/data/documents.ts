export type DocKind = "proposal" | "contract" | "invoice" | "file";
export type DocStatus = "waiting" | "accepted" | "paid" | "shared" | "declined";
export interface ClientDoc { id: string; name: string; kind: DocKind; version?: number; status: DocStatus; date: string; size: string; amount?: number; summary: string }

