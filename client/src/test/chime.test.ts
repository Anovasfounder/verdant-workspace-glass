import { expect, spyOn, test } from "bun:test";
import * as sounds from "@/lib/sounds.js";
import { messageReceived, playSound, setSound, unlockChime } from "@/lib/chime";

test("unlock retries, delivery deduplication, independent effects and mute", async () => {
  const original = Object.getOwnPropertyDescriptor(window, "AudioContext");
  const cue = spyOn(sounds, "playCue").mockImplementation(() => {});
  const restore = unlockChime();
  let attempts = 0;
  class Audio {
    state = "suspended";
    async resume() {
      if (++attempts === 1) throw new Error("Blocked");
      this.state = "running";
    }
  }
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    value: Audio,
  });
  try {
    window.dispatchEvent(new window.Event("pointerdown"));
    await Promise.resolve();
    window.dispatchEvent(new window.Event("touchend"));
    await Promise.resolve();
    expect(attempts).toBe(2);
    expect(cue).not.toHaveBeenCalled();

    messageReceived("chat-a-1");
    messageReceived("chat-a-1");
    messageReceived("chat-a-2");
    playSound("message-sent");
    playSound("thinking");
    playSound("victory");
    playSound("delete");
    setSound(false);
    playSound("delete");
    messageReceived("chat-a-3");
    expect(cue.mock.calls.map((call) => call[1])).toEqual([
      "message-received",
      "message-received",
      "message-sent",
      "thinking",
      "victory",
      "delete",
    ]);
    setSound(true);
    expect(cue).toHaveBeenCalledTimes(7);
  } finally {
    restore();
    cue.mockRestore();
    window.localStorage.removeItem("quicklee-sound");
    if (original) Object.defineProperty(window, "AudioContext", original);
    else Reflect.deleteProperty(window, "AudioContext");
  }
});
