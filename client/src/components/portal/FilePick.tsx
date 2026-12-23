import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { MAX_BYTES } from "@/lib/attachments";

/** Up to five files to send along with something (a change request): a quiet button and the picked names. */
export function FilePick({ files, onChange, label = "Attach a file", disabled = false }: { files: File[]; onChange: (f: File[]) => void; label?: string; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const add = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    const ok = picked.filter((f) => f.size > 0 && f.size + 16 <= MAX_BYTES);
    setError(ok.length < picked.length ? "Files have to be under 25 MB." : files.length + ok.length > 5 ? "Up to 5 files." : "");
    onChange([...files, ...ok].slice(0, 5));
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="gloss-btn type-footnote flex h-9 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-40"><Paperclip className="h-3.5 w-3.5" />{label}</button>
      <input ref={input} type="file" multiple hidden aria-label={label} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {files.map((f, i) => (
        <span key={`${f.name}-${i}`} className="capsule type-footnote flex h-9 max-w-[220px] items-center gap-1 rounded-full pl-3 pr-1">
          <span className="truncate">{f.name}</span>
          <button type="button" disabled={disabled} aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, k) => k !== i))} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-foreground/[0.06]"><X className="h-3.5 w-3.5" /></button>
        </span>
      ))}
      {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
    </div>
  );
}
