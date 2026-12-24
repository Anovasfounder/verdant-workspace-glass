"""Mixes sound/ to picture. python3 mix.py OUT.wav"""
import json, subprocess, sys, wave, numpy as np
C = json.loads(subprocess.check_output(["node", "-p", "JSON.stringify(require('./cues.js'))"]))
SR, T = 48000, C["T"]; N = int(SR * T); tt = np.arange(N) / SR
def load(n, af='anull'):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'sound/{n}.mp3', '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def peak(x, db): return x * 10 ** (db / 20) / np.abs(x).max()
def cut(x, a, b, i=.01, o=.04):              # a piece of a recording, with short fades
    x = x[int(a * SR):int(b * SR)].copy(); i, o = max(2, int(i * SR)), int(o * SR); x[:i] *= np.linspace(0, 1, i)[:, None]; x[-o:] *= np.linspace(1, 0, o)[:, None]; return x
def put(x, at, pre=0):                       # `pre`: where the sound's own hit is, so the hit lands on `at`
    o = np.zeros((N, 2)); s = int((at - pre) * SR); a = max(0, s); x = x[a - s:][:N - a]; o[a:a + len(x)] = x; return o
def smooth(x, k): n = len(x) + len(k); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(k / k.sum(), n), n)[len(k) // 2:][:len(x)]
v = peak(load('voice', 'highpass=f=75,acompressor=threshold=-24dB:ratio=3:attack=6:release=110'), -4)
def even(x):                                 # bring a quiet line up to the others, by 9 dB at most
    r = np.sqrt(smooth((x ** 2).mean(1), np.ones(4800))).max(); return x * np.clip(.17 / r, .5, 2.8)
voice = sum(put(even(cut(v, max(0, a - .04), b, .02, .05)), at - .04) for at, a, b in C['lines'])
e = np.sqrt(np.maximum(0, smooth((voice ** 2).mean(1), np.ones(4800)))); duck = 1 - .5 * smooth(np.clip(e / .05, 0, 1), np.hanning(9600))[:, None]
m = peak(load('music'), -9)                  # 120 beats a minute, closing hit at 8.0 in the recording
music = (put(cut(m, 0, 2.3, .003, .06), 0) + put(cut(m, 2, 9.3, .003, .5), 4) * np.interp(tt, (9.9, 10), (1, 2))[:, None]) * duck   # stops dead on "nothing", closing hit lands on the name at 10.0
air, thud, glass = load('air'), load('thud'), load('glass')
tap = peak(cut(glass, .2, .29, .002, .06), -19)
fx = put(peak(air, -17), 1.06, .47) + put(peak(air, -20), 2.22, .47) + put(tap, 2.44) + put(tap * .5, 2.78) + put(tap * 1.5, 6.64) + put(peak(air, -17), 7.2, .47) + put(tap, 7.8) + put(peak(thud, -9), 8.24, .29) + put(peak(glass, -22), 8.74, .21) + put(peak(thud, -12), 10, .29) + put(peak(glass, -20), 10.02, .21)
voice = np.tanh(voice * 1.1) / 1.1; x = voice + music + fx
def db(y, a, b): return round(20 * np.log10(np.sqrt((y[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9), 1)
for at, a, b in C['lines']: print(f'{at:5.1f}s voice {db(voice, at, at + b - a)} dB, music {db(music, at, at + b - a)} dB')
x = x / max(1, np.abs(x).max() / .98)
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
