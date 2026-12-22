"use client";

import { playCue } from "./sounds.js";
import { reduceMotionSetting } from "./motion-pref";

const KEY = "quicklee-sound";
let ctx: AudioContext | undefined;
let last = 0;
let enabled = true;

export function soundOn() {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(KEY) !== "off"
    );
  } catch {
    return enabled;
  }
}

export function setSound(on: boolean) {
  enabled = on;
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* Private browsing */
  }
  if (on) playSound("message-received");
}

// Resume inside the gesture, before network requests can consume user activation.
// Retry after interruptions. A blocked context must never hold up a user action.
async function play(draw?: (context: AudioContext) => void) {
  // Reduce motion (the in-app switch) silences every sound effect too.
  if (!soundOn() || reduceMotionSetting() || typeof window === "undefined") return;
  try {
    const AC =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    if (!ctx || ctx.state === "closed") ctx = new AC();
    const audio = ctx;
    if (audio.state !== "running") {
      const started = Date.now();
      await audio.resume();
      if (Date.now() - started > 1000 || !soundOn() || reduceMotionSetting()) return;
    }
    if (audio.state === "running") draw?.(audio);
  } catch {
    // Audio is optional on devices with restricted playback.
  }
}

export function unlockChime() {
  const unlock = () => {
    if (ctx?.state !== "running") void play();
  };
  const events = ["pointerdown", "touchend", "keydown", "click"];
  for (const event of events) window.addEventListener(event, unlock, true);
  return () => {
    for (const event of events) window.removeEventListener(event, unlock, true);
  };
}

export function playSound(name: Parameters<typeof playCue>[1]) {
  void play((context) => playCue(context, name));
}

// Both the inbox and an open thread can report the same delivery.
const received = new Set<string>();
export function messageReceived(key: string) {
  if (received.has(key)) return;
  received.add(key);
  if (received.size > 256) received.delete(received.values().next().value!);
  playSound("message-received");
}

export function chime() {
  const now = Date.now();
  if (now - last < 1200) return;
  last = now;
  void play(notification);
}

function notification(a: AudioContext) {
  const t = a.currentTime + 0.02;
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5000;
  lp.connect(a.destination);
  const note = (freq: number, start: number, peak: number) => {
    for (const [mult, amp, type] of [
      [1, 1, "sine"],
      [2, 0.16, "sine"],
      [3.01, 0.05, "triangle"],
    ] as const) {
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
