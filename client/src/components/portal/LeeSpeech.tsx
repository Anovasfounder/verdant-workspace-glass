import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Loader2, Square, Volume2 } from "lucide-react";

/** Joke and retro voices macOS ships alongside the real ones. */
const NOVELTY =
  /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Fred|Good News|Hysterical|Jester|Junior|Kathy|Organ|Pipe Organ|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley)\b/i;

/** Prefer premium/neural voices, then a calm known-good one, then the user's own accent. */
function rank(v: SpeechSynthesisVoice) {
  let score = 0;
  if (/premium|neural|natural/i.test(v.name)) score += 60;
  if (/enhanced|siri/i.test(v.name)) score += 40;
  if (
    /\b(Ava|Zoe|Evan|Nathan|Allison|Susan|Serena|Daniel|Karen|Samantha|Aria|Jenny|Guy)\b/i.test(
      v.name,
    )
  )
    score += 20;
  if (v.lang === navigator.language) score += 10;
  else if (v.lang.slice(0, 2) === navigator.language.slice(0, 2)) score += 3;
  return score;
}

/** Turn chat text into something a person would say out loud. */
function spoken(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "the link")
    .replace(/[*_`#>~|]+/g, "")
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, "$1 rupees")
    .replace(/\s[·•–—]\s/g, ", ")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(
      /\b(\d{1,2}) (Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g,
      "$2 $1",
    )
    .replace(/\n+/g, ". ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Lines for the voice. Long sentences are cut at commas, and the first piece
 * is kept short, so speech starts within about a second.
 */
function sentences(text: string) {
  const out: string[] = [];
  for (const s of text.match(/[^.!?]+[.!?]*/g) ?? []) {
    let rest = s.trim();
    while (rest) {
      const limit = out.length ? 140 : 48;
      if (rest.length <= limit) {
        out.push(rest);
        break;
      }
      const cut = rest.lastIndexOf(", ", limit);
      const at = cut > 12 ? cut + 1 : rest.indexOf(" ", limit);
      if (at < 0) {
        out.push(rest);
        break;
      }
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
  }
  return out.filter(Boolean);
}

/** Get a fresh reply ready in the background, so Read aloud plays at once. */
export function prepareLeeVoice(text: string) {
  if (!miraPossible()) return;
  const lines = sentences(spoken(text));
  if (lines.length) getEngine().postMessage({ type: "prepare", lines });
}

type Playback = {
  active: string | null;
  loading: string | null;
  toggle: (id: string, text: string) => void;
};
const Speech = createContext<Playback | null>(null);

type Heard =
  | { type: "ready" }
  | { type: "chunk"; id: string; audio: Float32Array; rate: number }
  | { type: "done"; id: string }
  | { type: "error"; id: string | null; message: string };

/** One Mira engine for the whole visit: switching chats must not reload the model. */
let engine: Worker | null = null;
let listener: ((e: MessageEvent<Heard>) => void) | null = null;
let warmed = false;

/**
 * Phones and tablets never load Mira: the model (~160 MB of fp16 weights on WebGPU, plus ONNX Runtime) is more than
 * iOS lets a tab hold, so Safari killed the workspace, reloaded it, warmed the model again and crashed again
 * ("A problem repeatedly occurred"). They read aloud with the device's own voice instead.
 */
const touchDevice = () =>
  window.matchMedia("(pointer: coarse)").matches ||
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

const miraPossible = () =>
  typeof window !== "undefined" &&
  "Worker" in window &&
  "AudioContext" in window &&
  !touchDevice();

function getEngine() {
  if (!engine) {
    engine = new Worker(new URL("./lee-voice.worker.ts", import.meta.url), {
      type: "module",
    });
    engine.onmessage = (e: MessageEvent<Heard>) => listener?.(e);
    engine.onerror = () =>
      listener?.({
        data: { type: "error", id: null, message: "worker" },
      } as MessageEvent<Heard>);
  }
  return engine;
}

/**
 * Load Mira in the background once the page is idle, so the first Read aloud
 * doesn't wait for the download. Skipped on Data Saver or very slow networks.
 */
export function warmLeeVoice() {
  if (warmed || !miraPossible()) return;
  const net = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (net?.saveData || /(^|-)2g$/.test(net?.effectiveType ?? "")) return;
  warmed = true;
  const go = () => getEngine().postMessage({ type: "warm" });
  if ("requestIdleCallback" in window)
    requestIdleCallback(go, { timeout: 4000 });
  else setTimeout(go, 1500);
}

/** Gap between sentences, like the films' Mira cut. */
const PAUSE = 0.22;

/**
 * Read aloud in Mira, Quicklee's own voice (Kokoro, run in this browser; the
 * text never leaves the device). The model downloads once on first use and is
 * cached. If it can't run here, the device's best installed voice reads instead.
 */
export function LeeSpeech({ children }: { children: ReactNode }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const [active, setActive] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice>(undefined);
  const mira = useRef<"unknown" | "broken">("unknown");
  const audio = useRef<{
    ctx: AudioContext;
    at: number;
    sources: AudioBufferSourceNode[];
  } | null>(null);
  const playing = useRef<string | null>(null);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return;
    const load = () => {
      const voices = synth
        .getVoices()
        .filter(
          (v) =>
            v.localService && /^en\b/i.test(v.lang) && !NOVELTY.test(v.name),
        );
      voices.sort((a, b) => rank(b) - rank(a));
      voiceRef.current = voices[0];
      setVoice(voices[0]);
    };
    load();
    synth.addEventListener("voiceschanged", load);
    return () => {
      synth.removeEventListener("voiceschanged", load);
      synth.cancel();
    };
  }, []);

  useEffect(() => {
    warmLeeVoice();
    return () => {
      if (playing.current) engine?.postMessage({ type: "stop" });
      listener = null;
      void audio.current?.ctx.close();
    };
  }, []);

  const canMira = miraPossible();

  function stopAll() {
    playing.current = null;
    engine?.postMessage({ type: "stop" });
    audio.current?.sources.forEach((s) => {
      s.onended = null;
      s.stop();
    });
    if (audio.current) audio.current.sources = [];
    if (current.current) {
      current.current = null;
      window.speechSynthesis.cancel();
    }
    setActive(null);
    setLoading(null);
  }

  function speakDevice(id: string, parts: string[]) {
    const voice = voiceRef.current;
    if (!voice) return stopAll();
    const lines = parts.map((part) => {
      const line = new SpeechSynthesisUtterance(part);
      line.voice = voice;
      line.lang = voice.lang;
      line.rate = 1.02;
      return line;
    });
    const last = lines[lines.length - 1]!;
    const finish = () => {
      if (current.current !== last) return;
      current.current = null;
      setActive(null);
    };
    last.onend = finish;
    lines.forEach((line) => (line.onerror = finish));
    current.current = last;
    setLoading(null);
    setActive(id);
    lines.forEach((line) => window.speechSynthesis.speak(line));
  }

  function onHeard({ data }: MessageEvent<Heard>) {
    if (data.type === "ready") return;
    if (data.type === "error") {
      mira.current = "broken";
      const id = playing.current;
      if (id && (data.id === id || data.id === null) && pending.current)
        speakDevice(id, pending.current);
      return;
    }
    if (data.id !== playing.current || !audio.current) return;
    const a = audio.current;
    if (data.type === "done") {
      const last = a.sources[a.sources.length - 1];
      if (!last) return stopAll();
      last.onended = () => {
        if (playing.current === data.id) stopAll();
      };
      return;
    }
    schedule(data.id, data.audio, data.rate);
  }

  function schedule(id: string, samples: Float32Array, rate: number) {
    const a = audio.current;
    if (!a) return;
    const buf = a.ctx.createBuffer(1, samples.length, rate);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(a.ctx.destination);
    const start = Math.max(a.ctx.currentTime + 0.02, a.at);
    src.start(start);
    a.at = start + buf.duration + PAUSE;
    a.sources.push(src);
    setLoading(null);
    setActive(id);
  }

  const pending = useRef<string[] | null>(null);

  function toggle(id: string, text: string) {
    const wasMine = active === id || loading === id;
    stopAll();
    if (wasMine) return;
    const parts = sentences(spoken(text));
    if (!parts.length) return;
    if (!canMira || mira.current === "broken") return speakDevice(id, parts);

    // Created inside the click, so the browser lets it play.
    audio.current ??= { ctx: new AudioContext(), at: 0, sources: [] };
    void audio.current.ctx.resume();
    audio.current.at = 0;
    playing.current = id;
    pending.current = parts;
    listener = onHeard;

    setLoading(id);
    getEngine().postMessage({ type: "speak", id, lines: parts });
  }

  return (
    <Speech.Provider
      value={canMira || voice ? { active, loading, toggle } : null}
    >
      {children}
    </Speech.Provider>
  );
}

export function ReadReply({
  id,
  text,
  fresh = false,
}: {
  id: string;
  text: string;
  /** A reply that just arrived: get its voice ready before anyone clicks. */
  fresh?: boolean;
}) {
  const speech = useContext(Speech);
  useEffect(() => {
    if (fresh && text) prepareLeeVoice(text);
  }, [fresh, text]);
  if (!speech) return null;
  const playing = speech.active === id;
  const loading = speech.loading === id;
  const label = loading
    ? "Getting the voice ready"
    : playing
      ? "Stop reading"
      : "Read aloud";
  return (
    <button
      type="button"
      className="lee-control"
      title={label}
      aria-label={label}
      aria-busy={loading}
      onClick={() => speech.toggle(id, text)}
    >
      {loading ? (
        <Loader2 size={15} className="animate-spin" />
      ) : playing ? (
        <Square size={13} fill="currentColor" />
      ) : (
        <Volume2 size={16} />
      )}
    </button>
  );
}
