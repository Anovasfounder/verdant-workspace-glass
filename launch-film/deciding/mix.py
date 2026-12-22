"""Mixes the ElevenLabs recordings in sound/ to picture. python3 mix.py OUT.wav"""
import subprocess, sys, wave, numpy as np
SR, T = 48000, 13.6; N = int(SR * T); tt = np.arange(N) / SR
def load(n, af='anull'):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'sound/{n}.mp3', '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def level(x, db, peak=True): return x * 10 ** (db / 20) / (np.abs(x).max() if peak else np.sqrt((x ** 2).mean()))
def put(x, at, pre=0):                       # `pre`: where the sound's own hit is, so the hit lands on `at`
    o = np.zeros((N, 2)); s = int((at - pre) * SR); a = max(0, s); x = x[a - s:][:N - a]; o[a:a + len(x)] = x; return o
def env(*k): return np.interp(tt, *zip(*k))[:, None]
v = level(load('voice', 'highpass=f=75,acompressor=threshold=-22dB:ratio=2.2:attack=12:release=160'), -5)
def say(a, b, at):                           # cut one line out of the take and place it
    x = v[int(a * SR):int(b * SR)].copy(); f = int(.02 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f:] *= np.linspace(1, 0, f)[:, None]; return put(x, at)
voice = say(0, 2.5, .62) + say(2.62, 4.3, 1.182 + 2.62) + say(4.3, 7.0, 2 + 4.3) + say(7.02, 7.6, 11.95 - .21)
e = np.sqrt(np.convolve((voice ** 2).mean(1), np.ones(4800) / 4800, 'same')); duck = 1 - .5 * np.convolve(np.clip(e / .05, 0, 1), np.hanning(14400) / np.hanning(14400).sum(), 'same')[:, None]
# the music's last chord is 6.73 s in; it lands as the glass opens onto the app
music = put(level(load('music'), -31, False), 8.95, 6.73) * env((0, 1), (8.4, 1), (9, 1.9), (11.6, 2.1), (12.6, 1.8), (T, 0)) * duck
day = put(level(load('meadow'), -41, False), 0) * env((0, 0), (.6, 1), (3, 1), (4.8, .1), (11, .1), (12, 0))
night = put(level(load('crickets'), -43, False), 2.9) * env((2.9, 0), (4.8, 1), (8.2, 1), (9.6, 0))
fx = put(level(load('glass'), -23), .55, .21) + put(level(load('air'), -25), 4.0, .47) + put(level(load('thud'), -19), 4.75, .29) + put(level(load('air'), -21), 9.2, .47) + put(level(load('glass'), -21), 12.2, .21)
m = (voice + music + day + night + fx) * env((0, 1), (T - .25, 1), (T, 0))
print('peaks dB', {k: round(20 * np.log10(np.abs(x).max()), 1) for k, x in dict(voice=voice, music=music, day=day, night=night, fx=fx, mix=m).items()})
m = m / max(1, np.abs(m).max() / .98)
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype('<i2').tobytes()); w.close()
