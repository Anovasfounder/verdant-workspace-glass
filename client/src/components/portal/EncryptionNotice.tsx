"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { useChatSecurity } from "@/lib/e2e/chat-keys";
import { Pop } from "./Pop";

/**
 * The end-to-end encryption note at the start of a conversation (DESIGN_SYSTEM.md §9 system
 * event: centred footnote pill). Tapping it explains who can read the chat and shows the
 * security code both sides can compare. `since`: older, unencrypted messages sit above it,
 * so it reads "from here on".
 *
 * Studio side (`portal` false): `other` is the client. Client portal: `other` is the studio
 * (clients may see the studio's own brand, so this side never names the platform).
 */
export function EncryptionNotice({
  chat,
  portal,
  other,
  since = false,
  compact = false,
}: {
  chat: string;
  portal: boolean;
  other: string;
  since?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sec = useChatSecurity(chat, portal);
  const first = other.split(" ")[0] || other;
  const line = since
    ? "Messages from here on are end-to-end encrypted."
    : portal
      ? `Messages and files with ${other} are end-to-end encrypted. Only you and ${other} can read them.`
      : `Messages and files with ${first} are end-to-end encrypted. Only your team and ${first} can read them.`;
  return (
    <span
      className={`relative mx-auto flex w-fit max-w-[min(560px,92%)] ${compact ? "my-1" : "my-4"}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`type-footnote flex items-start gap-2 rounded-[16px] bg-muted/70 text-left text-muted-foreground transition-colors hover:bg-muted ${compact ? "px-2.5 py-1" : "px-3.5 py-2"}`}
      >
        <Lock className="mt-[3px] h-3 w-3 shrink-0" />
        <span>
          {compact ? (
            "End-to-end encrypted"
          ) : (
            <>
              {line}{" "}
              <span className="font-medium text-foreground/80">Learn more</span>
            </>
          )}
        </span>
      </button>
      <Pop
        open={open}
        onClose={() => setOpen(false)}
        width={340}
        align="right"
        label="End-to-end encryption"
      >
        <div className="p-2">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-muted">
            <Lock className="h-4 w-4" />
          </span>
          <p className="type-headline mt-3">End-to-end encrypted</p>
          <p className="type-subhead mt-1.5 text-muted-foreground">
            {portal
              ? `Messages and files here are locked on your device and on ${other}'s devices. Only you and ${other} can read them. Not even the service that hosts this portal can.`
              : `Messages and files here are locked on your team's devices and on ${first}'s. Only your team and ${first} can read them. Not even Quicklee can.`}
          </p>
          {since && (
            <p className="type-footnote mt-2 text-muted-foreground">
              Earlier messages, sent before encryption was turned on, stay as
              they were.
            </p>
          )}
          <div className="mt-4 rounded-[18px] bg-muted/60 p-3.5">
            <p className="type-footnote font-medium">Security code</p>
            {sec.code ? (
              <p
                className="mt-2 grid grid-cols-4 gap-x-3 gap-y-1 font-mono text-[13px] tabular-nums tracking-wide"
                aria-label="Security code"
              >
                {sec.code.map((g, i) => (
                  <span key={i}>{g}</span>
                ))}
              </p>
            ) : (
              <p className="type-footnote mt-2 text-muted-foreground">
                Setting up encryption…
              </p>
            )}
            <p className="type-footnote mt-2.5 text-muted-foreground">
              Compare it with {portal ? other : first} on a call or in person.
              Matching codes mean both screens show the same set of devices.
              Check the device counts too. The code changes when a device joins or leaves.
            </p>
          </div>
          {sec.ready && (
            <p className="type-footnote mt-3 text-muted-foreground">
              {portal
                ? `${count(sec.client, "device")} on your side · ${count(sec.studio, "device")} at ${other}`
                : `${count(sec.studio, "device")} on your team · ${count(sec.client, "device")} of ${first}'s`}
            </p>
          )}
          {sec.locked && (
            <p className="type-footnote mt-2 text-muted-foreground">
              {portal
                ? `Some messages are still on their way to this device. They open once ${other} is next online.`
                : `Some messages are still on their way to this browser. They open once ${first} or a teammate opens this chat.`}
            </p>
          )}
        </div>
      </Pop>
    </span>
  );
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Where the notice goes: above the first message, or above the first encrypted one after older plain ones. */
export function noticeIndex(messages: { sealed?: boolean | undefined }[]): {
  at: number;
  since: boolean;
} {
  const first = messages.findIndex((m) => m.sealed);
  if (first === 0 || !messages.length) return { at: 0, since: false };
  // Only older plain messages so far: the next one sent will be encrypted.
  return { at: first < 0 ? messages.length : first, since: true };
}
