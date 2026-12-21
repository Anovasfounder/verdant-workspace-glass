/// <reference lib="webworker" />
/**
 * Lee's voice: Mira, the same Kokoro blend as the launch films
 * (launch-film/lee/voice-cut/Mira/voice.json). Runs entirely in this browser:
 * on the GPU (WebGPU, fp16: ~1s per line, 3x faster than speech). The model
 * (~160 MB) and voices are downloaded once from Hugging Face and cached;
 * the reply text never leaves the device.
 */
import { KokoroTTS } from "kokoro-js";
import { Tensor, env } from "@huggingface/transformers";

// Supply chain: transformers.js points ONNX Runtime at jsDelivr by default, so the runtime's
// JavaScript glue (ort-wasm-simd-threaded.jsep.mjs) and its .wasm would be downloaded and run from
// a third-party CDN without any integrity check (a dynamic import() can't carry SRI). With no path
// prefix, ONNX Runtime uses the glue already inside our own bundle and the .wasm the build emits
// under /_next/static/media, so nothing executable comes from outside this site.
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = {};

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
  | { type: "prepare"; lines: string[] }
  | { type: "stop" };

/** Every line made this visit, so replays and prepared replies play at once. */
const made = new Map<string, { audio: Float32Array; rate: number }>();
/** Lines to make in the background while nothing is being read. */
const backlog: string[] = [];
let speaking = false;
let busy: Promise<unknown> = Promise.resolve();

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
  // On the CPU (WASM, one thread) Kokoro runs ~2x slower than speech, so a
  // reply would stall. Without a GPU the page uses the device voice instead.
  const gpu = (
    navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }
  ).gpu;
  if (!(await gpu?.requestAdapter().catch(() => null)))
    throw new Error("no-gpu");
  const [tts, ...parts] = await Promise.all([
    KokoroTTS.from_pretrained(MODEL, { dtype: "fp16", device: "webgpu" }),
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

/** One line at a time through the model (it can't run two at once). */
function make(tts: KokoroTTS, line: string) {
  const hit = made.get(line);
  if (hit) return Promise.resolve(hit);
  const run = busy.then(async () => {
    const again = made.get(line);
    if (again) return again;
    const out = await tts.generate(line, {
      voice: "af_heart",
      speed: MIRA_SPEED,
    });
    const clip = {
      audio: new Float32Array(out.audio),
      rate: out.sampling_rate,
    };
    if (made.size > 400) made.delete(made.keys().next().value!);
    made.set(line, clip);
    return clip;
  });
  busy = run.catch(() => {});
  return run;
}

async function drain(tts: KokoroTTS) {
  while (backlog.length && !speaking) await make(tts, backlog.shift()!);
}

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  if (data.type === "stop") {
    job++;
    speaking = false;
    return;
  }
  try {
    ready ??= load();
    const tts = await ready;
    if (data.type === "warm") {
      // Run the model once so the first real line doesn't pay the start-up cost.
      await make(tts, "Hi.");
      return post({ type: "ready" });
    }
    if (data.type === "prepare") {
      backlog.push(...data.lines.filter((l) => !made.has(l)));
      return void drain(tts);
    }
    const mine = ++job;
    speaking = true;
    for (const line of data.lines) {
      if (mine !== job) return;
      const clip = await make(tts, line);
      if (mine !== job) return;
      const audio = clip.audio.slice();
      post({ type: "chunk", id: data.id, audio, rate: clip.rate }, [
        audio.buffer,
      ]);
    }
    if (mine === job) {
      speaking = false;
      post({ type: "done", id: data.id });
      void drain(tts);
    }
  } catch (err) {
    ready = null;
    speaking = false;
    post({
      type: "error",
      id: data.type === "speak" ? data.id : null,
      message: String(err),
    });
  }
};
