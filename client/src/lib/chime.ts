"use client";

/*
 * The notification sound: a soft, glassy rising fifth (A5 → E6), each note a sine with a faint
 * overtone, quick attack and a ~0.5s tail through a gentle low-pass. Made with Web Audio, so
 * there is no file to load. Browsers only allow sound after the person has interacted with the
 * page, so the audio is unlocked on the first tap or key press. Can be turned off in the bell.
 */
const KEY = "quicklee-sound";
let ctx: AudioContext | null = null;
let last = 0;

const audio = () => {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  return (ctx ??= new AC());
};

export const soundOn = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) !== "off";
export function setSound(on: boolean) {
  localStorage.setItem(KEY, on ? "on" : "off");
  if (on) chime();
}

/** Call once: unlocks audio on the first interaction. */
export function unlockChime() {
  const once = () => { void audio()?.resume(); window.removeEventListener("pointerdown", once); window.removeEventListener("keydown", once); };
  window.addEventListener("pointerdown", once, { once: true });
  window.addEventListener("keydown", once, { once: true });
}

export function chime() {
  if (!soundOn()) return;
  const now = Date.now();
  if (now - last < 1200) return; // a burst of events makes one sound
  last = now;
  const a = audio();
  if (!a) return;
  if (a.state !== "running") void a.resume().catch(() => {});
  const t = a.currentTime + 0.02;
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5000;
  lp.connect(a.destination);
  const note = (freq: number, start: number, peak: number) => {
    for (const [mult, amp, type] of [[1, 1, "sine"], [2, 0.16, "sine"], [3.01, 0.05, "triangle"]] as const) {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.value = freq * mult;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak * amp, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      o.connect(g).connect(lp);
      o.start(start);
      o.stop(start + 0.6);
    }
  };
  note(880, t, 0.08);
  note(1318.5, t + 0.085, 0.065);
}
