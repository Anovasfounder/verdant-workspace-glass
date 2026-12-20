/// <reference lib="webworker" />
/**
 * Lee's voice: Mira, the same Kokoro blend as the launch films
 * (launch-film/lee/voice-cut/Mira/voice.json). Runs entirely in this browser:
 * the model and voices are downloaded once from Hugging Face and cached;
 * the reply text never leaves the device.
 */
import { KokoroTTS } from "kokoro-js";
import { Tensor } from "@huggingface/transformers";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const MIRA: Record<string, number> = {
  af_heart: 0.57,
  af_bella: 0.28,
  af_sarah: 0.15,
};
const MIRA_SPEED = 0.99;

type Ask =
  | { type: "warm" }
  | { type: "speak"; id: string; lines: string[] }
  | { type: "stop" };

let ready: Promise<KokoroTTS> | null = null;
let job = 0;

async function voiceFile(name: string) {
  const url = `https://huggingface.co/${MODEL}/resolve/main/voices/${name}.bin`;
  const cache = await caches.open("kokoro-voices").catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return new Float32Array(await hit.arrayBuffer());
  const res = await fetch(url);
  const buf = await res.arrayBuffer();
  await cache?.put(url, new Response(buf.slice(0))).catch(() => {});
  return new Float32Array(buf);
}

async function load() {
  const [tts, ...parts] = await Promise.all([
    KokoroTTS.from_pretrained(MODEL, { dtype: "q8", device: "wasm" }),
    ...Object.keys(MIRA).map(voiceFile),
  ]);
  const weights = Object.values(MIRA);
  const mira = new Float32Array(parts[0]!.length);
  parts.forEach((p, i) => p.forEach((v, j) => (mira[j]! += v * weights[i]!)));
  // Same as kokoro-js's own generate_from_ids, with the blended style in place of one voice.
  tts.generate_from_ids = async (ids: Tensor, { speed = MIRA_SPEED } = {}) => {
    const at = 256 * Math.min(Math.max(ids.dims.at(-1)! - 2, 0), 509);
    const { waveform } = await tts.model({
      input_ids: ids,
      style: new Tensor("float32", mira.slice(at, at + 256), [1, 256]),
      speed: new Tensor("float32", [speed], [1]),
    });
    const audio = waveform.data as Float32Array;
    return { audio, sampling_rate: 24000 } as never;
  };
  return tts;
}

const post = (msg: unknown, transfer: Transferable[] = []) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  if (data.type === "stop") {
    job++;
    return;
  }
  try {
    ready ??= load();
    const tts = await ready;
    if (data.type === "warm") return post({ type: "ready" });
    const mine = ++job;
    for (const line of data.lines) {
      if (mine !== job) return;
      const out = await tts.generate(line, {
        voice: "af_heart",
        speed: MIRA_SPEED,
      });
      if (mine !== job) return;
      const audio = new Float32Array(out.audio);
      post({ type: "chunk", id: data.id, audio, rate: out.sampling_rate }, [
        audio.buffer,
      ]);
    }
    if (mine === job) post({ type: "done", id: data.id });
  } catch (err) {
    ready = null;
    post({
      type: "error",
      id: data.type === "speak" ? data.id : null,
      message: String(err),
    });
  }
};
