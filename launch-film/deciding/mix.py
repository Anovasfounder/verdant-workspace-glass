"""Mixes the ElevenLabs recordings in sound/ to picture. python3 mix.py OUT.wav VOICE"""
import json, subprocess, sys, wave, numpy as np
C = json.loads(subprocess.check_output(["node", "-p", "JSON.stringify(require('./cues.js'))"])); V = sys.argv[2]
SR, T = 48000, C["T"]; N = int(SR * T); tt = np.arange(N) / SR
def load(n, af='anull'):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'sound/{n}.mp3', '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def level(x, db, peak=True): return x * 10 ** (db / 20) / (np.abs(x).max() if peak else np.sqrt((x ** 2).mean()))
def put(x, at, pre=0):                       # `pre`: where the sound's own hit is, so the hit lands on `at`
    o = np.zeros((N, 2)); s = int((at - pre) * SR); a = max(0, s); x = x[a - s:][:N - a]; o[a:a + len(x)] = x; return o
def smooth(x, k): n = len(x) + len(k); return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(k / k.sum(), n), n)[len(k) // 2:][:len(x)]
def env(*k): return np.interp(tt, *zip(*k))[:, None]
v = level(load('voice-' + V, 'highpass=f=75,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=120'), -5)
def say(a, b, at):                           # cut one line out of the take and place it
    x = v[int(a * SR):int(b * SR)].copy(); f = int(.02 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f:] *= np.linspace(1, 0, f)[:, None]; return put(x, at)
voice = sum(say(max(0, w[0] - .04), w[-1], at - min(.04, w[0])) for w, at in zip(C['takes'][V], C['at']))
e = np.sqrt(np.maximum(0, smooth((voice ** 2).mean(1), np.ones(4800)))); duck = 1 - .5 * smooth(np.clip(e / .05, 0, 1), np.hanning(14400))[:, None]
# stand-in music: the piano at 1.2 times its speed; its last chord lands as the glass opens onto the app
music = put(level(load('music', 'atempo=1.2'), -33, False), 5.85, 5.61) * env((0, 1), (5.4, 1), (5.9, 1.9), (8.2, 1.9), (T, 0)) * duck
day = put(level(load('meadow'), -41, False), 0) * env((0, 1), (1.8, 1), (2.7, 0), (5.6, 0), (6.4, 1), (T, 0))
night = 0
fx = put(level(load('air'), -21), 2.2, .47) + put(level(load('thud'), -16), 2.62, .29) + put(level(load('air'), -18), 5.95, .47) + put(level(load('glass'), -18), 7.72, .21)
m = (voice + music + day + night + fx) * env((0, 1), (T - .25, 1), (T, 0))
print('peaks dB', {k: round(20 * np.log10(np.abs(x).max()), 1) for k, x in dict(voice=voice, music=music, day=day, fx=fx, mix=m).items()})
m = m / max(1, np.abs(m).max() / .98)
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype('<i2').tobytes()); w.close()
