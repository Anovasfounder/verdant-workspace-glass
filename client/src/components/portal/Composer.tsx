import { motion } from "framer-motion";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Paperclip, Smile } from "lucide-react";

/**
 * The message box for every chat (freelancer Chats, client Messages), modelled on the
 * Claude / ChatGPT composer: a large rounded field that grows with the text (up to ~8 lines)
 * and a toolbar row under it: attach, emoji, optional `tools` (message type chips) and send.
 * Enter sends, Shift+Enter adds a line. `above` is a row of quick replies over the box.
 */
export function Composer({ value, onChange, onSend, placeholder, tools, above, label = "Message" }: {
  value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; tools?: ReactNode; above?: ReactNode; label?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 208)}px`;
  }, [value]);
  const ready = !!value.trim();
  const file = useRef<HTMLInputElement>(null);
  const [emoji, setEmoji] = useState(false);
  // Files are named in the message until uploads are wired (PROJECT_GUIDE → Known gaps).
  const attach = (files: FileList | null) => { if (!files?.length) return; onChange(`${value}${value && !value.endsWith(" ") ? " " : ""}${[...files].map((f) => `📎 ${f.name}`).join(" ")} `); ref.current?.focus(); };
  const add = (e: string) => { onChange(value + e); setEmoji(false); ref.current?.focus(); };
  return (
    <div className="px-3 pb-3 pt-2 sm:px-6 sm:pb-5">
      {above && <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">{above}</div>}
      <form onSubmit={(e) => { e.preventDefault(); if (ready) onSend(); }} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.focus(); }} className="composer rounded-[26px]">
        <textarea ref={ref} rows={1} value={value} aria-label={label} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) onSend(); } }}
          className="type-body block max-h-52 min-h-[56px] w-full resize-none bg-transparent px-5 pb-1 pt-4 outline-hidden placeholder:text-muted-foreground/80" />
        <div className="flex items-center gap-1 px-2.5 pb-2.5 pt-1">
          <input ref={file} type="file" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = ""; }} />
          <button type="button" aria-label="Attach a file" onClick={() => file.current?.click()} className="composer-tool grid h-9 w-9 shrink-0 place-items-center rounded-full"><Paperclip className="h-[18px] w-[18px]" /></button>
          <span className="relative hidden sm:block">
            <button type="button" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji((v) => !v)} className="composer-tool grid h-9 w-9 shrink-0 place-items-center rounded-full"><Smile className="h-[18px] w-[18px]" /></button>
            {emoji && (
              <span className="pop-glass absolute bottom-11 left-0 z-10 grid w-[208px] grid-cols-6 gap-1 rounded-[18px] p-2 shadow-soft">
                {["👍", "🙏", "🙂", "😊", "🎉", "✅", "👀", "🔥", "💯", "❤️", "🤝", "⏳", "📎", "📅", "💸", "🚀", "😅", "🙌"].map((e) => (
                  <button key={e} type="button" onClick={() => add(e)} className="grid h-8 w-8 place-items-center rounded-[10px] text-[18px] hover:bg-foreground/[0.06]">{e}</button>
                ))}
              </span>
            )}
          </span>
          {tools && <div className="ml-1 flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">{tools}</div>}
          <span className="flex-1" />
          <span className="type-footnote mr-2 hidden text-muted-foreground/70 xl:inline">Enter to send · Shift + Enter for a new line</span>
          <motion.button type="submit" aria-label="Send" disabled={!ready} whileTap={{ scale: 0.9 }} animate={{ scale: ready ? 1 : 0.92 }}
            className="composer-send grid h-10 w-10 shrink-0 place-items-center rounded-full"><ArrowUp className="h-5 w-5" strokeWidth={2.4} /></motion.button>
        </div>
      </form>
    </div>
  );
}

/** A small toolbar chip for the composer (e.g. "Log revision"). */
export function ComposerChip({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`type-footnote flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium transition-colors ${on ? "bg-ink text-ink-foreground" : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"}`}>
      {icon}<span className={on ? "" : "hidden sm:inline"}>{children}</span>
    </button>
  );
}
