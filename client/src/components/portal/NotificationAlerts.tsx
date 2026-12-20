"use client";

import { Eye, FileSignature, IndianRupee, MessageCircle, PenLine, CloudUpload, UserPlus } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ActivityIcon } from "@/data/activity";
import type { Happening } from "@/data/live-activity";
import { useNotifications } from "@/lib/activity-feed";
import { chime, messageReceived } from "@/lib/chime";
import { navigateSheet } from "@/lib/navigate-sheet";
import { haptic } from "./Sheet";

const icons: Record<ActivityIcon, typeof Eye> = { upload: CloudUpload, sign: FileSignature, paid: IndianRupee, view: Eye, lead: UserPlus, message: MessageCircle, revision: PenLine };

/**
 * The moment a client does something (messages, opens, signs, pays…): a soft chime and a small
 * glass card at the bottom for a few seconds. Tapping it opens the right section. Only for
 * things that happen while the dashboard is open; what was already there stays quiet.
 * Mounted once per dashboard (Gate).
 */
export function NotificationAlerts() {
  const { list } = useNotifications();
  const known = useRef<Set<string> | null>(null);
  const opened = useRef(Date.now());
  useEffect(() => {
    if (!known.current) { known.current = new Set(list.map((h) => h.id)); return; }
    // New to this visit and recent (an old unread chat loading late isn't news).
    const fresh = list.filter((h) => !known.current!.has(h.id) && Date.parse(h.at) > opened.current - 60_000);
    list.forEach((h) => known.current!.add(h.id));
    if (!fresh.length) return;
    const chats = fresh.filter((h) => h.thumb === "chat" && Date.parse(h.at) >= opened.current);
    for (const chat of chats) messageReceived(chat.id);
    if (!chats.length && fresh.some((h) => h.thumb !== "chat")) chime();
    haptic(12);
    const top = fresh[0]!;
    toast.custom((t) => <AlertCard h={top} more={fresh.length - 1} onOpen={() => { toast.dismiss(t); navigateSheet(top.sheet, { replace: false }); }} />, { id: "live-alert", duration: 4500 });
  }, [list]);
  return null;
}

function AlertCard({ h, more, onOpen }: { h: Happening; more: number; onOpen: () => void }) {
  const I = icons[h.icon];
  return (
    <button type="button" onClick={onOpen} className="menu-glass flex w-full items-center gap-3 rounded-[24px] p-2.5 pr-4 text-left text-foreground">
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-ink text-ink-foreground">
        <I className="h-[18px] w-[18px]" />
        <span className="alert-ping absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-[var(--surface)]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-subhead block truncate"><b className="font-semibold">{h.subject}</b> <span className="text-muted-foreground">{h.verb}</span></span>
        <span className="type-footnote block text-muted-foreground">Just now{more > 0 ? ` · ${more} more` : ""}</span>
      </span>
    </button>
  );
}
