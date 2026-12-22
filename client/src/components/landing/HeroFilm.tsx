"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import {
  Captions,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as RPointerEvent,
} from "react";
import { EASE } from "./kit";

/*
 * The launch film (launch-film/paper, "From hello to paid"), shown where the first sheet slides over the hero.
 * Loading: only the poster at first; the video starts buffering once the page (and the meadow, the hero's LCP)
 * has loaded, and plays muted when it is on screen. Phones and Save-Data get the 720p cut, everyone else 1080p.
 * Controls: play, chapter timeline with hover preview, time, sound, captions, quality, fullscreen; keyboard too.
 */
const SRC = {
  "1080": "/landing/film/hero-1080.mp4",
  "720": "/landing/film/hero-720.mp4",
} as const;
type Quality = keyof typeof SRC;
const POSTER = "/landing/film/poster.webp";
const CAPTIONS = "/landing/film/captions.vtt";
const LENGTH = 100;
const CHAPTERS: [number, string][] = [
  [0, "Hello"],
  [9, "Home"],
  [11, "Marketing"],
  [15, "Leads & clients"],
  [21, "Documents"],
  [28, "Client portal"],
  [37, "Chat & team"],
  [49, "Projects"],
  [57, "Review"],
  [67, "Money"],
  [77, "Quick tools"],
  [81, "Ask Lee"],
  [92, "Hello to paid"],
];
const chapterAt = (t: number) => {
  let name = "Hello";
  for (const [at, n] of CHAPTERS) if (t >= at) name = n;
  return name;
};
const clock = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function Btn({
  label,
  onClick,
  children,
  active = false,
  className = "",
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      onClick={onClick}
      className={`ql-film-btn ${active ? "is-on" : ""} ${className}`}
    >
      {children}
    </button>
  );
}

export function HeroFilm() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null),
    bar = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string>();
  const [quality, setQuality] = useState<Quality>("1080");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [heard, setHeard] = useState(false); // the viewer has turned the sound on at least once
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(LENGTH);
  const [buffered, setBuffered] = useState(0);
  const [captions, setCaptions] = useState(false);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);
  const userPaused = useRef(false),
    dragging = useRef(false),
    idleTimer = useRef<number>(undefined);

  // Pick the cut, then start buffering once the page has loaded so the hero art is never held back.
  useEffect(() => {
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    const q: Quality =
      conn?.saveData || window.matchMedia("(max-width: 760px)").matches
        ? "720"
        : "1080";
    setQuality(q);
    const start = () => setSrc(SRC[q]);
    if (document.readyState === "complete") {
      start();
      return;
    }
    // Whichever comes first: the page finishing, or 2.5s (slow third-party loads mustn't hold the film back).
    const late = window.setTimeout(start, 2500);
    window.addEventListener("load", start, { once: true });
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("load", start);
    };
  }, []);

  // Plays muted while on screen, pauses when scrolled away (unless the viewer paused it).
  useEffect(() => {
    const v = video.current;
    if (!v || !src || reduce) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        if (e.isIntersecting && e.intersectionRatio > 0.35) {
          if (!userPaused.current && v.paused && !v.ended)
            v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      },
      { threshold: [0, 0.35, 0.6] },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [src, reduce]);

  useEffect(() => {
    const f = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  useEffect(() => {
    const t = video.current?.textTracks[0];
    if (t) t.mode = captions ? "showing" : "hidden";
  }, [captions, src]);

  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      if (!dragging.current) setIdle(true);
    }, 2400);
  }, []);
  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused || v.ended) {
      userPaused.current = false;
      if (v.ended) v.currentTime = 0;
      v.play().catch(() => {});
    } else {
      userPaused.current = true;
      v.pause();
    }
  };
  const sound = () => {
    const v = video.current;
    if (!v) return;
    // The first time sound comes on, start from the beginning so the narration makes sense.
    if (v.muted && !heard) {
      setHeard(true);
      v.currentTime = 0;
      userPaused.current = false;
      v.play().catch(() => {});
    }
    v.muted = !v.muted;
    setMuted(v.muted);
  };
  const seek = (t: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(t, 0), length - 0.05);
    setTime(v.currentTime);
  };
  const fullscreen = () => {
    const b = box.current,
      v = video.current as
        (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (b?.requestFullscreen)
      b.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.());
    else v?.webkitEnterFullscreen?.();
  };
  const switchQuality = () => {
    const v = video.current;
    if (!v) return;
    const next: Quality = quality === "1080" ? "720" : "1080",
      at = v.currentTime,
      was = !v.paused;
    setQuality(next);
    setSrc(SRC[next]);
    v.addEventListener(
      "loadedmetadata",
      () => {
        v.currentTime = at;
        if (was) v.play().catch(() => {});
      },
      { once: true },
    );
  };

  const timeAt = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * length;
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(timeAt(e.clientX));
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const t = timeAt(e.clientX);
    setHover(t);
    if (dragging.current) seek(t);
  };
  const up = () => {
    dragging.current = false;
  };

  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key.toLowerCase(),
      act: Record<string, () => void> = {
        " ": toggle,
        k: toggle,
        m: sound,
        f: fullscreen,
        c: () => setCaptions((x) => !x),
        arrowleft: () => seek(time - 5),
        arrowright: () => seek(time + 5),
      };
    // Space on a focused button should press that button, not toggle playback.
    if (
      !act[k] ||
      (k === " " && (e.target as HTMLElement).tagName === "BUTTON")
    )
      return;
    e.preventDefault();
    act[k]();
    wake();
  };

  const shown = !playing || !idle || hover !== null;
  const pct = (t: number) => `${(t / length) * 100}%`;

  return (
    <div id="film" className="ql-wrap ql-film-wrap">
      <div className="ql-film-head">
        <div>
          <p className="ql-film-kicker">The film · 1 min 40</p>
          <h2 className="ql-film-title">From hello to paid, in one tab.</h2>
        </div>
        <p className="ql-film-note">
          One client project, start to finish. Sound on for the story.
        </p>
      </div>

      <div className="ql-film-shell">
        <div
          ref={box}
          className={`ql-film ${shown ? "" : "ql-film-idle"}`}
          tabIndex={0}
          role="region"
          aria-label="Quicklee film: From hello to paid"
          onKeyDown={keys}
          onPointerMove={wake}
          onPointerLeave={() => playing && setIdle(true)}
        >
          <video
            ref={video}
            src={src}
            poster={POSTER}
            preload={src ? "auto" : "none"}
            muted={muted}
            playsInline
            aria-label="From hello to paid: a client project in Quicklee"
            onClick={toggle}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              wake();
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setEnded(true);
              setPlaying(false);
            }}
            onTimeUpdate={(e) => {
              if (!dragging.current) setTime(e.currentTarget.currentTime);
            }}
            onLoadedMetadata={(e) =>
              setLength(e.currentTarget.duration || LENGTH)
            }
            onProgress={(e) => {
              const b = e.currentTarget.buffered;
              if (b.length) setBuffered(b.end(b.length - 1));
            }}
          >
            <track
              kind="captions"
              src={CAPTIONS}
              srcLang="en"
              label="English"
            />
          </video>

          {/* Big play button while paused or before it starts. */}
          <AnimatePresence initial={false}>
            {!playing && (
              <motion.button
                key="big"
                type="button"
                onClick={toggle}
                aria-label={ended ? "Watch again" : "Play film"}
                initial={{ opacity: 0, scale: 0.86 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="ql-film-big"
              >
                {ended ? (
                  <RotateCcw className="h-7 w-7" />
                ) : (
                  <Play
                    className="h-8 w-8 translate-x-[2px]"
                    fill="currentColor"
                  />
                )}
              </motion.button>
            )}
          </AnimatePresence>

          {/* Sound prompt while it plays muted. */}
          <AnimatePresence>
            {playing && muted && (
              <motion.button
                key="snd"
                type="button"
                onClick={sound}
                className="ql-film-sound"
                initial={{ opacity: 0, y: -8, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <VolumeX className="h-4 w-4" />{" "}
                {heard ? "Sound off" : "Tap for sound"}
              </motion.button>
            )}
          </AnimatePresence>

          {/* Control bar */}
          <div className="ql-film-bar" aria-hidden={!shown}>
            <Btn label={playing ? "Pause (k)" : "Play (k)"} onClick={toggle}>
              {playing ? (
                <Pause className="h-[18px] w-[18px]" fill="currentColor" />
              ) : (
                <Play
                  className="h-[18px] w-[18px] translate-x-[1px]"
                  fill="currentColor"
                />
              )}
            </Btn>
            <span className="ql-film-time">
              {clock(time)}
              <i> / {clock(length)}</i>
            </span>

            <div
              ref={bar}
              className="ql-film-track"
              role="slider"
              tabIndex={-1}
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={Math.round(length)}
              aria-valuenow={Math.round(time)}
              aria-valuetext={`${clock(time)}, ${chapterAt(time)}`}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onPointerLeave={() => setHover(null)}
            >
              <div className="ql-film-rail">
                {CHAPTERS.map(([s], i) => {
                  const e = CHAPTERS[i + 1]?.[0] ?? length;
                  const fill = Math.min(Math.max((time - s) / (e - s), 0), 1),
                    load = Math.min(Math.max((buffered - s) / (e - s), 0), 1);
                  return (
                    <span
                      key={s}
                      className={`ql-film-seg ${hover !== null && hover >= s && hover < e ? "is-hover" : ""}`}
                      style={{
                        left: pct(s),
                        width: `calc(${pct(e - s)} - 3px)`,
                      }}
                    >
                      <b style={{ transform: `scaleX(${load})` }} />
                      <em style={{ transform: `scaleX(${fill})` }} />
                    </span>
                  );
                })}
              </div>
              <span className="ql-film-knob" style={{ left: pct(time) }} />
              {hover !== null && (
                <span
                  className="ql-film-tip"
                  style={{
                    left: `clamp(60px, ${pct(hover)}, calc(100% - 60px))`,
                  }}
                >
                  <b>{chapterAt(hover)}</b>
                  {clock(hover)}
                </span>
              )}
            </div>

            <span className="ql-film-chapter">{chapterAt(time)}</span>
            <Btn label={muted ? "Sound on (m)" : "Mute (m)"} onClick={sound}>
              {muted ? (
                <VolumeX className="h-[18px] w-[18px]" />
              ) : (
                <Volume2 className="h-[18px] w-[18px]" />
              )}
            </Btn>
            <Btn
              label="Captions (c)"
              onClick={() => setCaptions((x) => !x)}
              active={captions}
            >
              <Captions className="h-[18px] w-[18px]" />
            </Btn>
            <button
              type="button"
              onClick={switchQuality}
              title="Quality"
              aria-label={`Quality ${quality}p, switch`}
              className="ql-film-q"
            >
              {quality}p
            </button>
            <Btn
              label={full ? "Exit full screen (f)" : "Full screen (f)"}
              onClick={fullscreen}
            >
              {full ? (
                <Minimize className="h-[18px] w-[18px]" />
              ) : (
                <Maximize className="h-[18px] w-[18px]" />
              )}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
