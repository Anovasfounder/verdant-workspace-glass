import type { Command } from "@/app/actions/chat";
import { useState } from "react";

export function MessageActions({
  id,
  text,
  run,
}: {
  id: string;
  text: string;
  run: (cmd: Command) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null)
    return (
      <form
        className="ml-auto flex max-w-md items-center gap-2 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          void run({ id, op: "edit", text: draft });
          setDraft(null);
        }}
      >
        <textarea
          autoFocus
          aria-label="Edit message"
          className="capsule min-w-0 flex-1 p-3"
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit">Save</button>
        <button type="button" onClick={() => setDraft(null)}>
          Cancel
        </button>
      </form>
    );
  return (
    <div className="type-caption flex justify-end gap-3 px-2 text-muted-foreground">
      <button onClick={() => setDraft(text)}>Edit</button>
      <button
        onClick={() => {
          if (confirm("Delete this message for everyone?"))
            void run({ op: "delete", id });
        }}
      >
        Delete
      </button>
    </div>
  );
}
