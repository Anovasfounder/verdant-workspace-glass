import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Square, Volume2 } from "lucide-react";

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
        .filter((v) => v.localService && /^en\b/i.test(v.lang));
      setVoice(voices.find((v) => v.lang === navigator.language) ?? voices[0]);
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
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.onend = line.onerror = () => {
      if (current.current !== line) return;
      current.current = null;
      setActive(null);
    };
    current.current = line;
    setActive(id);
    window.speechSynthesis.speak(line);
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
