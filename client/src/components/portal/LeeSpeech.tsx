import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Square, Volume2 } from "lucide-react";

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

function sentences(text: string) {
  return (text.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
}

type Playback = {
  active: string | null;
  toggle: (id: string, text: string) => void;
};
const Speech = createContext<Playback | null>(null);

/** Only offer voices installed on this device. Workspace replies can contain private details. */
export function LeeSpeech({ children }: { children: ReactNode }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const [active, setActive] = useState<string | null>(null);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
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
      setVoice(voices[0]);
    };
    load();
    synth.addEventListener("voiceschanged", load);
    return () => {
      synth.removeEventListener("voiceschanged", load);
      if (current.current) {
        current.current = null;
        synth.cancel();
      }
    };
  }, []);

  function toggle(id: string, text: string) {
    if (!voice) return;
    if (current.current) {
      current.current = null;
      window.speechSynthesis.cancel();
      setActive(null);
      if (active === id) return;
    }
    const parts = sentences(spoken(text));
    if (!parts.length) return;
    // One utterance per sentence: natural pauses, and Chrome doesn't cut long replies off.
    const lines = parts.map((part) => {
      const line = new SpeechSynthesisUtterance(part);
      line.voice = voice;
      line.lang = voice.lang;
      line.rate = 1.02;
      line.pitch = 1;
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
    setActive(id);
    lines.forEach((line) => window.speechSynthesis.speak(line));
  }

  return (
    <Speech.Provider value={voice ? { active, toggle } : null}>
      {children}
    </Speech.Provider>
  );
}

export function ReadReply({ id, text }: { id: string; text: string }) {
  const speech = useContext(Speech);
  if (!speech) return null;
  const playing = speech.active === id;
  const label = playing ? "Stop reading" : "Read aloud";
  return (
    <button
      type="button"
      className="lee-control"
      title={label}
      aria-label={label}
      onClick={() => speech.toggle(id, text)}
    >
      {playing ? (
        <Square size={13} fill="currentColor" />
      ) : (
        <Volume2 size={16} />
      )}
    </button>
  );
}
