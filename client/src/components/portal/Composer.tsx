import { motion } from "framer-motion";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MAX_BYTES, readableSize } from "@/lib/attachments";
import { ArrowUp, Paperclip, Smile, X } from "lucide-react";

/**
 * The message box for every chat (freelancer Chats, client Messages), modelled on the
 * Claude / ChatGPT composer: a large rounded field that grows with the text (up to ~8 lines)
 * and a toolbar row under it: attach, emoji, optional `tools` (message type chips) and send.
 * Enter sends, Shift+Enter adds a line. `above` is a row of quick replies over the box.
 */
export function Composer({
  upload,
  value,
  onChange,
  onSend,
  placeholder,
  tools,
  above,
  label = "Message",
}: {
  upload?:
    | ((file: File, progress: (percent: number) => void) => Promise<void>)
    | undefined;
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  placeholder: string;
  tools?: ReactNode;
  above?: ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 208)}px`;
  }, [value]);
  const [queue, setQueue] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const busy = progress !== null;
  const ready = !busy && (!!value.trim() || queue.length > 0);
  const submit = async () => {
    if (!ready) return;
    if (!queue.length) {
      onSend();
      return;
    }
    if (!upload) return;
    setError("");
    setProgress(0);
    try {
      for (const item of queue) {
        setProgress(0);
        await upload(item, setProgress);
        setQueue((q) => q.slice(1));
      }
      if (value.trim()) onSend();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Try again.");
    } finally {
      setProgress(null);
    }
  };
  const file = useRef<HTMLInputElement>(null);
  const [emoji, setEmoji] = useState(false);
  const attach = (files: FileList | null) => {
    if (!files?.length || busy) return;
    if (!upload) {
      setError("File sharing is available in connected chats.");
      return;
    }
    if (queue.length + files.length > 10) {
      setError("Select up to 10 files per send.");
      return;
    }
    if ([...files].some((f) => !f.size || f.size > MAX_BYTES)) {
      setError("Choose non-empty files up to 25 MB each.");
      return;
    }
    setError("");
    setQueue((q) => [...q, ...files]);
    ref.current?.focus();
  };
  const add = (e: string) => {
    onChange(value + e);
    setEmoji(false);
    ref.current?.focus();
  };
  return (
    <div className="px-3 pb-3 pt-2 sm:px-6 sm:pb-5">
      {above && (
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
          {above}
        </div>
      )}
      {error && (
        <p role="alert" className="type-footnote p-2 text-destructive">
          {error}
        </p>
      )}
      {queue.length > 0 && (
        <div className="mb-2 max-h-36 overflow-auto rounded-2xl bg-surface-2 p-2">
          {queue.map((f, i) => (
            <div
              key={i}
              className="type-footnote flex items-center gap-2 px-2 py-1"
            >
              <Paperclip size={15} />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span>{readableSize(f.size)}</span>
              {i === 0 && busy ? (
                <span role="status">
                  {progress === 100 ? "Saving…" : progress + "%"}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={"Remove " + f.name}
                  onClick={() => setQueue((q) => q.filter((_, n) => i !== n))}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.focus();
        }}
        className="composer rounded-[26px]"
      >
        <textarea
          disabled={busy}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              attach(e.clipboardData.files);
            }
          }}
          ref={ref}
          rows={1}
          value={value}
          aria-label={label}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void submit();
            }
          }}
          className="type-body block max-h-52 min-h-[56px] w-full resize-none bg-transparent px-5 pb-1 pt-4 outline-hidden placeholder:text-muted-foreground/80"
        />
        <div className="flex items-center gap-1 px-2.5 pb-2.5 pt-1">
          <input
            ref={file}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              attach(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy}
            title="Attach files up to 25 MB each"
            aria-label="Attach a file"
            onClick={() => file.current?.click()}
            className="composer-tool grid h-9 w-9 shrink-0 place-items-center rounded-full"
          >
            <Paperclip className="h-[18px] w-[18px]" />
          </button>
          <span className="relative hidden sm:block">
            <button
              type="button"
              disabled={busy}
              aria-label="Emoji"
              aria-expanded={emoji}
              onClick={() => setEmoji((v) => !v)}
              className="composer-tool grid h-9 w-9 shrink-0 place-items-center rounded-full"
            >
              <Smile className="h-[18px] w-[18px]" />
            </button>
            {emoji && (
              <span data-picker="" className="menu-glass absolute bottom-11 left-0 z-10 grid w-[208px] grid-cols-6 gap-1 rounded-[18px] p-2 shadow-soft">
                {[
                  "👍",
                  "🙏",
                  "🙂",
                  "😊",
                  "🎉",
                  "✅",
                  "👀",
                  "🔥",
                  "💯",
                  "❤️",
                  "🤝",
                  "⏳",
                  "📎",
                  "📅",
                  "💸",
                  "🚀",
                  "😅",
                  "🙌",
                ].map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => add(e)}
                    className="grid h-8 w-8 place-items-center rounded-[10px] text-[18px] hover:bg-foreground/[0.06]"
                  >
                    {e}
                  </button>
                ))}
              </span>
            )}
          </span>
          {tools && (
            <div className="ml-1 flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
              {tools}
            </div>
          )}
          <span className="flex-1" />
          <span className="type-footnote mr-2 hidden text-muted-foreground/70 xl:inline">
            Enter to send · Shift + Enter for a new line
          </span>
          <motion.button
            type="submit"
            aria-label="Send"
            disabled={!ready}
            whileTap={{ scale: 0.9 }}
            animate={{ scale: ready ? 1 : 0.92 }}
            className="composer-send grid h-10 w-10 shrink-0 place-items-center rounded-full"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={2.4} />
          </motion.button>
        </div>
      </form>
    </div>
  );
}

/** A small toolbar chip for the composer (e.g. "Log revision"). */
export function ComposerChip({
  on,
  onClick,
  icon,
  children,
}: {
  on: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`type-footnote flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium transition-colors ${on ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"}`}
    >
      {icon}
      <span className={on ? "" : "hidden sm:inline"}>{children}</span>
    </button>
  );
}
