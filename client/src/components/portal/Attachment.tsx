import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { readableSize, type DisplayAttachment } from "@/lib/attachments";

export function Attachment({
  file,
  compact = false,
}: {
  file: DisplayAttachment;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const download = file.url + "&download=1";
  return (
    <div className={compact ? "min-w-0" : "w-[min(340px,56vw)] max-w-full"}>
      {!compact && !broken && file.type === "image" && (
        <a
          href={download}
          download={file.name}
          aria-label={"Download " + file.name}
        >
          {/* Private media needs the viewer's cookies on the initial request. */}
          <img
            src={file.url}
            loading="lazy"
            decoding="async"
            alt={file.name}
            onError={() => setBroken(true)}
            className="max-h-96 w-full rounded-2xl bg-black/5 object-contain"
          />
        </a>
      )}
      {!compact && !broken && file.type === "video" && (
        <video
          src={file.url}
          controls
          playsInline
          preload="none"
          aria-label={file.name}
          onError={() => setBroken(true)}
          className="max-h-96 w-full rounded-2xl bg-black"
        />
      )}
      {broken && (
        <p className="type-caption">Preview unavailable. Download to open.</p>
      )}
      <a
        className="flex min-w-0 items-center gap-2 py-2 text-left"
        href={download}
        download={file.name}
        aria-label={"Download " + file.name}
      >
        <FileText className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {file.name}
          </span>
          <span className="block text-xs opacity-75">
            {readableSize(file.size)}
          </span>
        </span>
        <Download className="h-4 w-4 shrink-0" />
      </a>
    </div>
  );
}
