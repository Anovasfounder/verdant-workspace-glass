"use client";

import { createContext, useContext } from "react";
import type { Overview, Ticket } from "@/data/admin";
import { Card } from "./Kit";

export const FounderData = createContext<{ overview: Overview; tickets: Ticket[] } | null>(null);
export function useFounder() {
  const data = useContext(FounderData);
  if (!data) throw new Error("FounderData is missing");
  return data;
}

/** A card for something we have no source for yet. */
export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card inner="p-pad">
      <div className="grid min-h-[160px] place-items-center text-center">
        <div><p className="type-headline">{title}</p><p className="type-subhead mx-auto mt-1 max-w-[52ch] text-muted-foreground">{children}</p></div>
      </div>
    </Card>
  );
}
