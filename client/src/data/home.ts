import type { GlossName } from "@/components/brand/GlossIcon";
export type Tint = "mint" | "lime" | "peach" | "rose";
export interface Stat { id: string; label: string; value: number; prefix?: string; note: string; tint: Tint; trend?: number[] }
export interface ActionItem { id: string; kind: string; meta: string; title: string; cta: string; /** GlossLine icon for the row; defaults to one worked out from the kind. */ icon?: GlossName }
export interface Notice { id: string; text: string; time: string; tone: "success" | "info" | "neutral"; /** Small line under the text; defaults to one worked out from the tone. */ meta?: string }
export interface Project { id: string; name: string; client: string; progress: number; due: string; revisionsUsed: number; revisionsIncluded: number; stage: string }

