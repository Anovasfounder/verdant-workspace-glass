import { Paperclip } from "lucide-react";
import type { SupportAttachment } from "@/data/support";

export function SupportFile({ file }: { file: SupportAttachment }) {
  return (
    <a
      download
      href={`/api/support?file=${encodeURIComponent(file.id)}`}
      className="type-footnote mt-2 inline-flex max-w-full items-center gap-2 rounded-xl border border-foreground/15 px-3 py-2 hover:bg-foreground/5"
    >
      <Paperclip className="h-4 w-4 shrink-0" />
      <span className="truncate">{file.name}</span>
      <span className="shrink-0 text-muted-foreground">
        {Math.ceil(file.size / 1024)} KB
      </span>
    </a>
  );
}
