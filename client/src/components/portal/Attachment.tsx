import { Download, FileText, Lock, Play } from "lucide-react";
import { useEffect, useState } from "react";
import {
  mediaMimes,
  mediaType,
  readableSize,
  type DisplayAttachment,
} from "@/lib/attachments";
import { decryptFile, type FileSecret } from "@/lib/e2e/crypto";

/**
 * An end-to-end encrypted file: fetched as ciphertext, decrypted here, shown from a blob: URL.
 * The blob only gets a media type when the bytes really are that media (never an HTML type a
 * sender could choose), so opening it can't run anything on this site.
 */
async function decrypted(
  url: string,
  secret: FileSecret,
): Promise<{ url: string; inline: boolean }> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw Error("unavailable");
  const bytes = await decryptFile(await res.arrayBuffer(), secret);
  const inline =
    mediaMimes.includes(secret.m) &&
    mediaType(bytes.subarray(0, 32), secret.m) !== "file";
  return {
    url: URL.createObjectURL(
      new Blob([bytes], {
        type: inline ? secret.m : "application/octet-stream",
      }),
    ),
    inline,
  };
}

function useDecrypted(file: DisplayAttachment, auto: boolean) {
  const [want, setWant] = useState(auto);
  const [out, set] = useState<
    { url: string; inline: boolean } | "loading" | "failed" | null
  >(null);
  useEffect(() => {
    if (!file.secret || !want) return;
    let alive = true,
      made: string | null = null;
    set("loading");
    decrypted(file.url, file.secret).then(
      (r) => {
        made = r.url;
        if (alive) set(r);
        else URL.revokeObjectURL(r.url);
      },
      () => alive && set("failed"),
    );
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file.url, file.secret, want]);
  return { state: out, load: () => setWant(true) };
}

function saveBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

export function Attachment({
  file,
  compact = false,
}: {
  file: DisplayAttachment;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const sealed = !!file.secret;
  // Encrypted images open by themselves; videos and other files when asked (they can be large).
  const plain = useDecrypted(file, sealed && !compact && file.type === "image");
  const ready =
    plain.state && typeof plain.state === "object" ? plain.state : null;
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (saving && ready) saveBlob(ready.url, file.name);
    if (saving && (ready || plain.state === "failed")) setSaving(false);
  }, [saving, ready, plain.state, file.name]);
  // Sample files on /demo have their own address; the server's takes a download flag.
  const download = file.url.startsWith("/api/") ? file.url + "&download=1" : file.url;
  const src = sealed ? (ready?.inline ? ready.url : null) : file.url;
  const failed =
    broken ||
    plain.state === "failed" ||
    (sealed && !!ready && !ready.inline && file.type !== "file");
  const row = (
    <>
      <FileText className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className="flex items-center gap-1 text-xs opacity-75">
          {sealed && (
            <Lock className="h-3 w-3" aria-label="End-to-end encrypted" />
          )}
          {saving ||
          (sealed && plain.state === "loading" && file.type === "file")
            ? "Decrypting…"
            : readableSize(file.size)}
        </span>
      </span>
      <Download className="h-4 w-4 shrink-0" />
    </>
  );
  return (
    <div className={compact ? "min-w-0" : "w-[min(340px,56vw)] max-w-full"}>
      {!compact &&
        !failed &&
        file.type === "image" &&
        (src ? (
          sealed ? (
            <button
              type="button"
              onClick={() => ready && saveBlob(ready.url, file.name)}
              aria-label={"Download " + file.name}
              className="block w-full"
            >
              <img
                src={src}
                alt={file.name}
                onError={() => setBroken(true)}
                className="max-h-96 w-full rounded-2xl bg-black/5 object-contain"
              />
            </button>
          ) : (
            <a
              href={download}
              download={file.name}
              aria-label={"Download " + file.name}
            >
              {/* Private media needs the viewer's cookies on the initial request. */}
              <img
                src={src}
                loading="lazy"
                decoding="async"
                alt={file.name}
                onError={() => setBroken(true)}
                className="max-h-96 w-full rounded-2xl bg-black/5 object-contain"
              />
            </a>
          )
        ) : (
          <div className="grid h-40 w-full animate-pulse place-items-center rounded-2xl bg-black/5">
            <Lock className="h-5 w-5 opacity-40" />
          </div>
        ))}
      {!compact &&
        !failed &&
        file.type === "video" &&
        (src ? (
          <video
            src={src}
            controls
            playsInline
            preload={sealed ? "auto" : "none"}
            aria-label={file.name}
            onError={() => setBroken(true)}
            className="max-h-96 w-full rounded-2xl bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={plain.load}
            disabled={plain.state === "loading"}
            aria-label={"Play " + file.name}
            className="grid h-40 w-full place-items-center rounded-2xl bg-black text-white"
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              {plain.state === "loading" ? (
                "Decrypting…"
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Play video
                </>
              )}
            </span>
          </button>
        ))}
      {failed && (
        <p className="type-caption">Preview unavailable. Download to open.</p>
      )}
      {sealed ? (
        <button
          type="button"
          className="flex w-full min-w-0 items-center gap-2 py-2 text-left"
          aria-label={"Download " + file.name}
          onClick={() => {
            if (ready) saveBlob(ready.url, file.name);
            else {
              setSaving(true);
              plain.load();
            }
          }}
        >
          {row}
        </button>
      ) : (
        <a
          className="flex min-w-0 items-center gap-2 py-2 text-left"
          href={download}
          download={file.name}
          aria-label={"Download " + file.name}
        >
          {row}
        </a>
      )}
    </div>
  );
}
