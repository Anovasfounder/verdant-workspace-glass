# Original score for the X cut: one tick per cut, a deep hit on the cut to black,
# a key click per typed character, and a quiet swell that resolves on the end card.
import sys, wave, numpy as np
R = 48000
DUR = 8.7
CUTS = [0,.067,.133,.2,.333,.4,.467,.55,.633,.717,.817,.917,1.033,1.15,1.283,1.433,1.583,1.75,1.933,2.133,2.35,2.583,2.833,3.1,3.383,3.7,4.033,4.4,4.8,5.233,5.7,6.2]
CUTS = [round(t*60)/60 for t in CUTS]
TYPE_AT, CHAR, TEXT = 6.72, 0.03, 'Get paid with quicklee.pro'
rng = np.random.default_rng(7)
out = np.zeros((int(R*DUR)+R, 2))

def env(n, tau): return np.exp(-np.arange(n)/(tau*R))
def place(sig, t, pan=0.0, gain=1.0):
    i = int(t*R); sig = sig*gain
    l, r = np.sqrt(.5*(1-pan)), np.sqrt(.5*(1+pan))
    out[i:i+len(sig), 0] += sig*l; out[i:i+len(sig), 1] += sig*r
def hp(x, a=.92):  # one-pole high-pass
    y = np.zeros_like(x); p = 0; px = 0
    for i, v in enumerate(x): p = a*(p+v-px); px = v; y[i] = p
    return y
def lp(x, a):
    a = np.broadcast_to(np.asarray(a, float), x.shape)
    y = np.zeros_like(x); p = 0.0
    for i in range(len(x)): p += a[i]*(x[i]-p); y[i] = p
    return y

def tick(k, spacing):
    n = int(.09*R); t = np.arange(n)/R
    f = 2300*(1+.08*rng.standard_normal())
    body = 150 + 40*rng.random()
    click = hp(rng.standard_normal(n))*env(n, .0028)*.9
    tone = np.sin(2*np.pi*f*t)*env(n, .010)*.45
    thump = np.sin(2*np.pi*body*t)*env(n, .018 + .03*min(spacing, .5))*.55
    return click + tone + thump

for i, t in enumerate(CUTS[:-1]):
    spacing = CUTS[i+1]-t
    place(tick(i, spacing), t, pan=(.25 if i % 2 else -.25), gain=.55 + .5*min(spacing/.5, 1))

# swell under the montage: filtered noise rising into the hit
n = int(6.2*R); t = np.arange(n)/R
swell = lp(rng.standard_normal(n), .02 + .1*(t/6.2)**2)*(.05 + .5*(t/6.2)**3)
place(swell, 0, gain=.5)
# reverse whoosh just before the hit
n = int(.32*R); w = lp(rng.standard_normal(n), .25)*np.linspace(0, 1, n)**3
place(w, 6.2 - .32, gain=.55)

# the hit on the cut to black
n = int(1.6*R); t = np.arange(n)/R
f = 46 + 90*np.exp(-t/.05)
sub = np.sin(2*np.pi*np.cumsum(f)/R)*env(n, .32)
crack = lp(rng.standard_normal(n), .35)*env(n, .025)
place(sub*1.0 + crack*.6, CUTS[-1], gain=1.0)

# resolving chord under the end card
n = int((DUR - 6.2)*R); t = np.arange(n)/R
chord = sum(np.sin(2*np.pi*f*t + p)/(j+1)**.3 for j, (f, p) in enumerate([(220, 0), (277.18, 1), (329.63, 2), (440, .5), (554.37, 1.7)]))
a = np.minimum(1, t/.25)*np.exp(-t/1.1)*np.minimum(1, (DUR-6.2-t)/.4)
place(chord*a*.06, CUTS[-1])

# key clicks while typing
for j, ch in enumerate(TEXT):
    n = int(.05*R); tt = np.arange(n)/R
    k = hp(rng.standard_normal(n), .97)*env(n, .0018)*.7 + np.sin(2*np.pi*(3100 + 500*rng.random())*tt)*env(n, .004)*.18
    if ch == ' ': k *= .6; k += np.sin(2*np.pi*120*tt)*env(n, .012)*.3
    place(k, TYPE_AT + j*CHAR + .004*rng.standard_normal(), pan=.2*rng.standard_normal(), gain=.55)

out = out[:int(R*DUR)]
out *= 10**(-1/20)/np.abs(out).max()
fade = int(.08*R); out[-fade:] *= np.linspace(1, 0, fade)[:, None]
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'xcut.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(R)
    f.writeframes((out*32767).astype('<i2').tobytes())
print('ok')
