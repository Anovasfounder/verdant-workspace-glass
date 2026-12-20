// Adapted from Cue Sounds (sounds.cuedesign.space). Share one output chain for all five presets.
let nb = null;
function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function tone(ctx, out, t, { f, f2, glide, type = 'sine', peak = .3, attack = .003, decay = .12, detune = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (glide || decay));
  env(g, t, peak, attack, decay);
  o.connect(g).connect(out); o.start(t); o.stop(t + attack + decay + .05);
  return o;
}
function noiseSrc(ctx) {
  if (!nb || nb.sampleRate !== ctx.sampleRate) {
    nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nb.getChannelData(0); let s = 11, last = 0;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; const w = (s / 2147483647) * 2 - 1; last = (last + .04 * w) / 1.04; d[i] = w * .6 + last * 3; }
  }
  const n = ctx.createBufferSource(); n.buffer = nb; return n;
}
function noise(ctx, out, t, { freq = 3000, freq2, q = 1, type = 'bandpass', peak = .2, attack = .001, decay = .03 }) {
  const n = noiseSrc(ctx), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(freq, t);
  if (freq2) fl.frequency.exponentialRampToValueAtTime(freq2, t + attack + decay);
  env(g, t, peak, attack, decay);
  n.connect(fl).connect(g).connect(out); n.start(t); n.stop(t + attack + decay + .05);
}
function hit(x, o, t, { f = 3000, q = 2, type = 'bandpass', peak = .4, decay = .01, attack = .0005, round = true }) {
  noise(x, o, t, { freq: f, q, type, peak: peak * .8, attack, decay });
  // every click also gets a tiny round "tock" under it (a short sine an octave below the click),
  // the difference between a dry "tsk" and a click that feels good under the finger
  if (!round) return;
  const tf = Math.max(260, Math.min(2200, f * .5));
  tone(x, o, t, { f: tf * 1.12, f2: tf, glide: .02, peak: peak * .22, attack: .0015, decay: Math.max(.025, decay * 3) });
}
function whoosh(x, o, t, { f1 = 600, f2 = 2400, q = 1.2, dur = .25, peak = .3, rise = .4 }) {
  const n = noiseSrc(x), fl = x.createBiquadFilter(), g = x.createGain();
  fl.type = 'bandpass'; fl.Q.value = q; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * rise); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  n.connect(fl).connect(g).connect(o); n.start(t); n.stop(t + dur + .05);
}
const lp6 = (x, o, t, f, q = .7) => { const l = x.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.connect(o); return l; };
function chain(c) {
  const warm = c.createBiquadFilter(); warm.type = 'lowshelf'; warm.frequency.value = 220; warm.gain.value = 3;
  const tame = c.createBiquadFilter(); tame.type = 'highshelf'; tame.frequency.value = 5500; tame.gain.value = -6;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 11000; lp.Q.value = .5;
  const sat = c.createWaveShaper(), N = 1024, cv = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1; cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
  sat.curve = cv; sat.oversample = '2x';
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 2.5; comp.attack.value = .004; comp.release.value = .12;
  const v = c.createGain(); v.gain.value = .9;
  const dry = c.createGain(), mix = c.createGain();
  dry.connect(warm).connect(tame).connect(lp).connect(sat).connect(mix);
  // early reflections: the sound bounces once off a near wall on each side
  [[.011, .7, .2], [.019, -.7, .16]].forEach(([d, p, g]) => {
    const dl = c.createDelay(.05), gg = c.createGain(), pn = c.createStereoPanner(), f = c.createBiquadFilter();
    dl.delayTime.value = d; gg.gain.value = g; pn.pan.value = p; f.type = 'lowpass'; f.frequency.value = 3500;
    sat.connect(dl).connect(f).connect(gg).connect(pn).connect(mix);
  });
  // the tail: a short soft room, generated here
  const verb = c.createConvolver(), sr = c.sampleRate, len = Math.floor(sr * 1.1), ir = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let s = 3 + ch * 7;
    for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = ((s / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 4) * (i < sr * .015 ? i / (sr * .015) : 1); } }
  verb.buffer = ir; const wet = c.createGain(); wet.gain.value = .2; const dark = c.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 3200;
  sat.connect(dark).connect(verb).connect(wet).connect(mix);
  mix.connect(comp).connect(v).connect(c.destination);
  dry.wet = wet; dry.vol = v;
  return dry;
}
function foley(x, o, t, strikes, r = 1, seed = 1) {
  /*
   * foley(): the modal material models and the renderer are adapted from the jiggicons runtime (src/engine/library-sfx.mjs),
   * MIT License, Copyright (c) 2026 Adrian Abelarde.
   * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
   * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
   * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
   * persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice
   * and this permission notice shall be included in all copies or substantial portions of the Software.
   * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
   * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
   * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
   * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   */
  const TAU = 2 * Math.PI, rate = x.sampleRate;
  const modes = (u, list) => { let s = 0; for (const [hz, g, d] of list) s += g * Math.exp(-u / d) * Math.sin(TAU * hz * u); return s; };
  const glide = (u, a, b, k) => TAU * (b * u + (a - b) * k * (1 - Math.exp(-u / k)));
  const M = {
    wood: [.0015, .55, .2, 1, (u, n, p) => modes(u * p, [[392, .75, .045], [655, .4, .03], [1046, .22, .018], [1580, .09, .011]]) + .32 * n * Math.exp(-u / .003)],
    brass: [.002, .4, 1, .68, (u, n, p) => modes(u * p, [[620, .42, .3], [623, .26, .26], [1240, .22, .2], [1612, .17, .14], [2050, .07, .085]]) + .12 * n * Math.exp(-u / .004)],
    glass: [.0012, .55, .4, .55, (u, n, p) => modes(u * p, [[1180, .5, .09], [1188, .2, .075], [2620, .12, .04]]) + .14 * n * Math.exp(-u / .0015)],
    metal: [.0008, .65, .13, .8, (u, n, p) => modes(u * p, [[420, .28, .028], [740, .45, .02], [1180, .28, .012], [1890, .1, .007]]) + .32 * n * Math.exp(-u / .002)],
    plastic: [.001, .65, .12, .95, (u, n, p) => modes(u * p, [[660, .55, .022], [1190, .27, .013], [1880, .09, .007]]) + .36 * n * Math.exp(-u / .0025)],
    paper: [.001, .45, .08, .85, (u, n, p) => modes(u * p, [[520, .35, .012], [980, .17, .007]]) + .3 * n * Math.exp(-u / .004)],
    cardboard: [.003, .38, .2, 1, (u, n, p) => modes(u * p, [[210, .65, .04], [470, .3, .028], [880, .14, .014]]) + .34 * n * Math.exp(-u / .01)],
    cloth: [.002, .24, .1, 1, (u, n, p) => Math.exp(-u / .032) * Math.sin(TAU * 170 * p * u) + modes(u * p, [[380, .12, .015]]) + .12 * n * Math.exp(-u / .004)],
    rubber: [.002, .32, .2, 1, (u, n, p) => Math.exp(-u / .04) * Math.sin(glide(u, 205 * p, 190 * p, .02)) + modes(u * p, [[520, .15, .02]]) + .25 * n * Math.exp(-u / .01)],
    tick: [.0006, .7, .06, .7, (u, n, p) => modes(u * p, [[640, .25, .01], [880, .45, .012], [1320, .2, .006]]) + .34 * n * Math.exp(-u / .0015)],
    coin: [.001, .4, .45, .5, (u, n, p) => modes(u * p, [[1320, .45, .13], [1328, .2, .11], [1980, .2, .08]]) + .12 * n * Math.exp(-u / .002)],
    blip: [.002, .7, .12, .55, (u, n, p) => Math.exp(-u / .03) * (Math.sin(TAU * 780 * p * u) + .22 * Math.sin(TAU * 1560 * p * u)) + .16 * n * Math.exp(-u / .0015)],
    air: [.002, .22, .12, .75, (u, n, p) => { const ph = glide(u, 330 * p, 300 * p, .025); return Math.exp(-u / .03) * (Math.sin(ph) + .1 * Math.sin(2 * ph)) + .12 * n * Math.exp(-u / .01); }],
    bubble: [.002, .55, .18, .8, (u, n, p) => { const ph = glide(u, 530 * p, 560 * p, .02); return Math.exp(-u / .045) * (Math.sin(ph) + .25 * Math.sin(2 * ph)) + .14 * n * Math.exp(-u / .002); }],
    water: [.002, .3, .18, .75, (u, n, p) => Math.exp(-u / .04) * Math.sin(glide(u, 600 * p, 640 * p, .02)) + .08 * n * Math.exp(-u / .003)],
    spring: [.002, .25, .3, .65, (u, n, p) => Math.exp(-u / .09) * Math.sin(TAU * 260 * p * u + .25 * Math.sin(TAU * 14 * u) * Math.exp(-u / .08)) + .08 * n * Math.exp(-u / .005)],
    leaf: [.0008, .45, .05, .55, (u, n, p) => modes(u * p, [[760, .22, .009], [1150, .3, .006], [1720, .16, .004]]) + .22 * n * Math.exp(-u / .0015)],
    shutter: [.0008, .28, .14, .8, (u, n, p) => { const ck = (v) => v < 0 ? 0 : modes(v * p, [[860, .4, .008], [1450, .24, .005]]) + .25 * n * Math.exp(-v / .0025); return ck(u) + .7 * ck(u - .048) + .08 * n * Math.exp(-(((u - .024) / .016) ** 2)); }],
    heartbeat: [.006, .09, .3, 1, (u, n, p) => { const ph = glide(u, 96 * p, 88 * p, .033); return .83 * Math.exp(-u / .052) * Math.sin(ph) + .37 * Math.exp(-u / .039) * Math.sin(ph * 2.06) + .18 * Math.exp(-u / .027) * Math.sin(ph * 3.45) + .2 * n * Math.exp(-u / .025); }],
    stone: [.001, .4, .13, 1, (u, n, p) => modes(u * p, [[290, .6, .03], [690, .3, .015], [1380, .13, .008]]) + .38 * n * Math.exp(-u / .004)],
    // soft materials (10 Dec, for Cloud): no hard edge anywhere; the noise is kept very dark (low texture) so it reads as stuffing, not hiss
    cotton: [.012, .035, .26, 1.4, (u, n, p) => .45 * Math.exp(-u / .045) * Math.sin(TAU * 92 * p * u) + 1.6 * n * Math.min(1, u / .018) * Math.exp(-u / .055)],
    fluff: [.03, .05, .45, 1.3, (u, n, p) => .35 * Math.exp(-u / .09) * Math.sin(glide(u, 78 * p, 62 * p, .06)) + 1.4 * n * Math.min(1, u / .05) * Math.exp(-u / .11)],
    wool: [.008, .14, .22, 1.1, (u, n, p) => n * Math.exp(-u / .06) * (.55 + .45 * Math.sin(TAU * 38 * p * u)) + .2 * Math.exp(-u / .03) * Math.sin(TAU * 140 * p * u)],
    squish: [.01, .06, .3, 1.2, (u, n, p) => .6 * Math.exp(-u / .07) * Math.sin(glide(u, 210 * p, 130 * p, .05)) + .9 * n * Math.min(1, u / .02) * Math.exp(-u / .05)],
    // 20 more (10 Dec, Alok: "existing material se sab same lag rahe"): each its own physics, not a re-pitch of another
    // hard and bright
    ceramic: [.0006, .75, .18, .6, (u, n, p) => modes(u * p, [[1850, .45, .05], [2620, .12, .04], [2980, .3, .032], [4420, .15, .02]]) + .3 * n * Math.exp(-u / .0012)],   // a mug rim: hard, glossy
    marble: [.0005, .85, .06, .6, (u, n, p) => modes(u * p, [[1720, .2, .01], [2480, .5, .012], [4060, .3, .008]]) + .4 * n * Math.exp(-u / .0008)],   // dense stone, very short
    acrylic: [.0007, .7, .1, .8, (u, n, p) => modes(u * p, [[870, .2, .016], [1420, .45, .02], [2310, .3, .012]]) + .35 * n * Math.exp(-u / .0012)],   // clear plastic sheet: clacky
    keycap: [.0008, .65, .07, .9, (u, n, p) => modes(u * p, [[340, .45, .025], [1150, .4, .012], [2400, .1, .006]]) + .3 * n * Math.exp(-u / .0018)],   // a keyboard key bottoming out
    pebble: [.0005, .8, .06, .6, (u, n, p) => { const ck = (v) => v < 0 ? 0 : modes(v * p, [[2250, .4, .006], [3600, .2, .004]]) + .3 * n * Math.exp(-v / .0008); return ck(u) + .6 * ck(u - .014); }],   // two little stones knock
    // ringing metals
    aluminum: [.0008, .6, .35, .55, (u, n, p) => modes(u * p, [[960, .35, .12], [1580, .15, .06], [2690, .3, .08], [5260, .12, .04]]) + .2 * n * Math.exp(-u / .0015)],   // thin sheet: tinny, inharmonic
    tin: [.001, .5, .4, .55, (u, n, p) => modes(u * p, [[760, .35, .15], [766, .3, .14], [1215, .22, .1], [1990, .12, .06]]) + .2 * n * Math.exp(-u / .002)],   // a tin lid: two close modes beat
    crystal: [.0008, .5, .6, .45, (u, n, p) => modes(u * p, [[3140, .4, .25], [3152, .3, .22], [6280, .08, .08]]) + .12 * n * Math.exp(-u / .0008)],   // a cut-glass ting, high and shimmering
    // hollow and woody
    bamboo: [.001, .5, .16, .95, (u, n, p) => modes(u * p, [[505, .7, .055], [1390, .3, .022], [2610, .08, .01]]) + .25 * n * Math.exp(-u / .002)],   // a hollow tube knock
    cork: [.001, .45, .08, .9, (u, n, p) => Math.exp(-u / .012) * Math.sin(glide(u, 980 * p, 620 * p, .006)) + .3 * n * Math.exp(-u / .003)],   // a cork pressed in: a short dropping pop
    clay: [.003, .25, .14, 1.2, (u, n, p) => modes(u * p, [[105, .8, .04], [255, .35, .025], [560, .1, .012]]) + .45 * n * Math.exp(-u / .012)],   // wet clay: heavy, dead thud
    // soft, slick and stretchy
    leather: [.002, .35, .16, 1, (u, n, p) => modes(u * p, [[150, .7, .035], [410, .25, .02], [930, .08, .01]]) + .3 * n * Math.exp(-u / .012) * (1 + .5 * Math.sin(TAU * 35 * u))],   // a leather cover: dull, with a creak
    felt: [.003, .15, .08, 1.3, (u, n, p) => .6 * Math.exp(-u / .016) * Math.sin(TAU * 130 * p * u) + .6 * n * Math.exp(-u / .014)],   // felt pad: the most damped tap there is
    velvet: [.014, .2, .14, 1.4, (u, n, p) => n * Math.min(1, u / .012) * Math.exp(-u / .04) + .15 * Math.exp(-u / .03) * Math.sin(TAU * 110 * p * u)],   // a soft brush, slow in
    satin: [.008, .6, .12, 1, (u, n, p) => n * Math.min(1, u / .008) * Math.exp(-u / .035) * (.6 + .4 * Math.sin(TAU * 70 * p * u))],   // a slick ribbon swish
    foil: [.001, .9, .1, .9, (u, n, p) => n * Math.exp(-u / .03) * (Math.sin(TAU * 31 * p * u) ** 8 + .25)],   // foil crinkles in little bursts
    sponge: [.012, .18, .16, 1.3, (u, n, p) => n * Math.min(1, u / .015) * Math.exp(-u / .05) + .3 * Math.exp(-u / .05) * Math.sin(glide(u, 120 * p, 80 * p, .04))],   // a damp sponge squashed
    silicone: [.003, .3, .16, 1, (u, n, p) => Math.exp(-u / .045) * Math.sin(glide(u, 330 * p, 470 * p, .03) + .6 * Math.sin(TAU * 28 * u)) + .1 * n * Math.exp(-u / .006)],   // a silicone button: squeaky, bouncy
    vinyl: [.002, .45, .12, 1, (u, n, p) => Math.exp(-u / .03) * Math.sin(glide(u, 420 * p, 240 * p, .025)) + .35 * n * Math.exp(-u / .012)],   // a vinyl flap slaps down
    elastic: [.002, .35, .18, .9, (u, n, p) => Math.exp(-u / .06) * Math.sin(glide(u, 280 * p, 235 * p, .03) + 2.2 * Math.exp(-u / .02) * Math.sin(TAU * 45 * u)) + .15 * n * Math.exp(-u / .005)],   // an elastic band twangs
  };
  const end = Math.max(...strikes.map(([m, at]) => at + M[m][2]));
  const buf = x.createBuffer(1, Math.ceil((end + .06) * rate), rate), d = buf.getChannelData(0);
  strikes.forEach(([m, at, v = 1, p = 1], k) => {
    const [attack, texture, tail, level, voice] = M[m];
    let st = (seed + 4821 * (k + 1)) >>> 0; const rand = () => { st = (st + 0x6D2B79F5) >>> 0; let z = st; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return (((z ^ (z >>> 14)) >>> 0) / 4294967296) * 2 - 1; };
    const pitch = Math.min(1.26, Math.max(.8, Math.pow(p, .55))) * r, a = Math.round(at * rate), b = Math.min(d.length, a + Math.ceil(tail * rate));
    let c = 0;
    for (let i = a; i < b; i++) { const u = (i - a) / rate; c += texture * (rand() - c); d[i] += v * level * (1 - Math.exp(-u / attack)) * voice(u, c, pitch) * Math.min(1, (b - i) / (.015 * rate)); }
  });
  const sm = Math.exp(-TAU * 6000 / rate);
  for (let pass = 0; pass < 2; pass++) { let q = 0; for (let i = 0; i < d.length; i++) q = d[i] = d[i] * (1 - sm) + q * sm; }
  const dry = d.slice(), dk = Math.exp(-TAU * 2500 / rate);
  for (const [ms, g] of [[9, .16], [15, .11], [23, .07], [31, .04]]) { const off = Math.round(ms / 1000 * rate); let q = 0; for (let i = off; i < d.length; i++) { q = dry[i - off] * (1 - dk) + q * dk; d[i] += g * q; } }
  d[d.length - 1] = 0;
  const s = x.createBufferSource(); s.buffer = buf; s.connect(o); s.start(t);
}
function cue2(x, o, t, steps, r = 1, mat = 'glass') {
  const M = { glass: { lp: 11500, wet: .1 }, crystal: { lp: 12000, wet: .12 }, wood: { lp: 7500, wet: .05 }, soft: { lp: 6500, wet: .06 }, pixel: { lp: 5200, wet: 0 } }[mat] || { lp: 9000, wet: .05 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hz = (n) => {
    if (typeof n !== 'string') return n;
    const m = /^([A-G])(#?)(\d)$/.exec(n);
    return 440 * Math.pow(2, ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12);
  };
  const snap = (f) => 440 * Math.pow(2, Math.round(12 * Math.log2(f / 440)) / 12);
  const filt = (type, f, q = .7) => { const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // the bus: high-pass, material low-pass, drive, soft clip
  // a fresh DynamicsCompressor swallows its first ~50 ms, which is the click: so no compressor here, only a
  // soft clip that rounds peaks off (the site's output chain already compresses)
  const lim = x.createGain(); lim.gain.value = 1.4;
  const clip = x.createWaveShaper(), cv = new Float32Array(1025);
  for (let i = 0; i < cv.length; i++) { const v = i / 512 - 1, a = Math.abs(v); cv[i] = Math.sign(v) * (a < .65 ? a : .65 + .3 * Math.tanh((a - .65) / .3)); }
  clip.curve = cv; clip.oversample = '2x';
  lim.connect(clip).connect(o);
  const hi = x.createGain();
  hi.connect(filt('highpass', 120, .6)).connect(filt('lowpass', M.lp, .5)).connect(lim);
  const lo = x.createGain();
  lo.connect(filt('highpass', 45, .6)).connect(filt('lowpass', 2400, .5)).connect(lim);
  // a short bright room: noise tail of .16 s plus four early taps, fed only above 450 Hz
  if (M.wet) {
    const sr = x.sampleRate, len = Math.floor(sr * .16), ir = x.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * .03));
      [[.006, .6], [.011, -.45], [.019, .3], [.029, -.2]].forEach(([s, g]) => { d[Math.floor(s * sr) + ch * 41] += g; });
    }
    const cv2 = x.createConvolver(); cv2.buffer = ir;
    const send = x.createGain(); send.gain.value = M.wet;
    hi.connect(filt('highpass', 450, .7)).connect(cv2).connect(send).connect(lim);
  }
  // noise, made once per sound, levelled so every burst has the same weight
  const nb = x.createBuffer(1, x.sampleRate, x.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (dest, at, a, d, g) => {
    const e = x.createGain();
    e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(g, at + a);
    e.gain.exponentialRampToValueAtTime(1e-4, at + a + d); e.gain.setValueAtTime(0, at + a + d + .002);
    e.connect(dest); return e;
  };
  const pan = (dest, p) => { if (!p) return dest; const s = x.createStereoPanner(); s.pan.value = clamp(p, -.6, .6); s.connect(dest); return s; };
  const osc = (dest, at, { f, to, glide = .08, type = 'sine', a = .0012, d = .1, g = .3, drop = 0 }) => {
    if (f > 15000 || g <= 0) return;
    const v = x.createOscillator(); v.type = type;
    if (drop) { v.frequency.setValueAtTime(f * (1 + drop), at); v.frequency.exponentialRampToValueAtTime(f, at + .012); } else v.frequency.setValueAtTime(f, at);
    if (to) v.frequency.exponentialRampToValueAtTime(to, at + Math.max(.014, glide));
    v.connect(env(dest, at, a, d, g)); v.start(at); v.stop(at + a + d + .01);
  };
  const burst = (dest, at, { f, q = 2, d = .004, g = .3, type = 'bandpass' }) => {
    const s = x.createBufferSource(); s.buffer = nb;
    s.connect(filt(type, clamp(f, 60, 16000), q)).connect(env(dest, at, .0004, d, g));
    s.start(at, Math.random() * .9); s.stop(at + d + .01);
  };
  // the material's tick: what you hear in the first 5 ms
  const tick = (dest, at, f, g) => {
    if (mat === 'glass' || mat === 'crystal') { burst(dest, at, { f: clamp(f * 1.5, 3000, 8500), q: 2, d: .0025, g: g * .8 }); osc(dest, at, { f: clamp(f * 1.2, 2000, 6500), d: .022, g: g * .4 }); }
    else if (mat === 'wood') { burst(dest, at, { f: clamp(f * .6, 600, 2500), q: 1.6, d: .005, g: g * 1.1 }); osc(dest, at, { f: clamp(f * .35, 300, 900), d: .02, g: g * .5 }); }
    else if (mat === 'pixel') { osc(dest, at, { f: snap(clamp(f / 3, 500, 1400)), type: 'square', a: .0004, d: .012, g: g * .35 }); }
    else { burst(dest, at, { f: clamp(f, 1200, 4000), q: 1.4, type: 'lowpass', d: .003, g: g * .6 }); }
  };
  for (const s of steps) {
    const [k, at0] = s, at = t + at0;
    if (k === 'n') {
      let [, , n, to, d = .15, g = .5, p = 0] = s;
      let f = hz(n) * r, f2 = to ? hz(to) * r : 0;
      while (f < 170) { f *= 2; if (f2) f2 *= 2; }
      const dest = pan(hi, p), gl = Math.min(d * .85, .12);
      if (mat === 'crystal') {
        // glass with a twin a hair sharp (the two beat, like a real glass), a little longer ring and an airy top
        const len = clamp(d * .6, .06, .26);
        [[1, 1, 1], [1.007, .45, .9], [2.76, .38, .45], [5.4, .16, .25], [8.93, .07, .14]].forEach(([m, gg, dd]) => osc(dest, at, { f: f * m, to: f2 && f2 * m, glide: gl, a: .0008, d: Math.max(.012, len * dd), g: g * gg * .5, drop: .006 }));
      } else if (mat === 'glass') {
        const len = clamp(d * .5, .045, .2);
        [[1, 1, 1], [2.76, .42, .42], [5.4, .2, .22], [8.93, .09, .12]].forEach(([m, gg, dd]) => osc(dest, at, { f: f * m, to: f2 && f2 * m, glide: gl, a: .0008, d: Math.max(.012, len * dd), g: g * gg * .55, drop: .008 }));
      } else if (mat === 'wood') {
        const len = clamp(d * .35, .03, .12);
        [[1, 1, 1], [2.57, .3, .35], [4.1, .1, .2]].forEach(([m, gg, dd]) => osc(dest, at, { f: f * m, to: f2 && f2 * m, glide: gl, a: .001, d: Math.max(.01, len * dd), g: g * gg * .6, drop: .015 }));
      } else if (mat === 'pixel') {
        const len = clamp(d * .4, .02, .08);
        osc(dest, at, { f: snap(f), to: f2 && snap(f2), glide: gl, type: 'square', a: .0005, d: len, g: g * .22 });
      } else {
        const len = clamp(d * .45, .035, .18);
        osc(dest, at, { f, to: f2, glide: gl, a: .0012, d: len, g: g * .7, drop: .012 });
        osc(dest, at, { f: f * 2, to: f2 && f2 * 2, glide: gl, d: len * .35, g: g * .14 });
      }
      tick(dest, at, clamp(f * 4, 2400, 6000), g * .45);
    } else if (k === 'k') {
      const [, , g = .4, f = 3200, p = 0] = s;
      tick(pan(hi, p), at, f * r, g * 2.2);
    } else if (k === 'b') {
      const [, , g = .7, f = 90] = s, c = clamp(f * r, 60, 240);
      osc(lo, at, { f: c * 2.2, to: c, glide: .03, a: .0008, d: mat === 'wood' ? .08 : .065, g: g * .8 });
      osc(lo, at, { f: c * 2.4, to: c * 2, glide: .02, a: .0006, d: .03, g: g * .28 });
      tick(hi, at, mat === 'glass' || mat === 'crystal' ? 3200 : 1800, g * .4);
    } else if (k === 's') {
      const [, , f1, f2, d = .2, g = .3] = s, a = f1 * r, b = (f2 || f1) * r, len = Math.min(d, .42);
      const bed = x.createBufferSource(); bed.buffer = nb; bed.loop = true;
      const bf = filt('bandpass', clamp(a, 60, 16000), 1.2); bf.frequency.exponentialRampToValueAtTime(clamp(b, 60, 16000), at + len);
      const be = x.createGain(); be.gain.setValueAtTime(0, at); be.gain.linearRampToValueAtTime(g * .25, at + len * .3); be.gain.exponentialRampToValueAtTime(1e-4, at + len);
      bed.connect(bf).connect(be).connect(hi); bed.start(at, Math.random() * .5); bed.stop(at + len + .01);
      const n = Math.max(3, Math.round(len / .03));
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), f = clamp(a * Math.pow(b / a, u), 700, 7000), w = Math.pow(Math.sin(Math.PI * clamp(u * .85 + .12, 0, 1)), .8);
        burst(hi, at + u * len * .9, { f, q: 4, d: .0028, g: g * .4 * w });
        if (mat === 'glass' || mat === 'crystal') osc(hi, at + u * len * .9, { f: f * 1.2, d: .008, g: g * .15 * w });
      }
    }
  }
}
const SOUNDS = {
  'message-received': { gain: 0.859, play: (x, o, t, r) => { foley(x, o, t, [['bubble', 0, .26, .8]], r, 801); cue2(x, o, t, [['n', .03, 'F#5', 0, .1, .3], ['n', .11, 'B4', 0, .32, .32]], r, 'soft'); } },
  'victory': { gain: 0.4, play: (x, o, t, r) => {
    const hz = (n) => 440 * Math.pow(2, n / 12) * r;
    const dum = (at, n, pk) => { tone(x, o, t + at, { f: hz(n) * 1.06, f2: hz(n), glide: .05, peak: pk, attack: .004, decay: .45 }); noise(x, o, t + at, { freq: 260, type: 'lowpass', peak: pk * .35, attack: .002, decay: .06 }); };
    const brass = (at, n, d, pk) => [-.08, .08].forEach((dt) => { tone(x, o, t + at, { f: hz(n + dt), type: 'triangle', peak: pk, attack: .035, decay: d }); tone(x, o, t + at, { f: hz(n + dt), type: 'sawtooth', peak: pk * .14, attack: .05, decay: d * .8 }); });
    dum(0, -19, .5); dum(.2, -19, .45);
    dum(.42, -24, .6);
    [-12, -8, -5, 0].forEach((n, i) => brass(.42, n, 1.4, .1 - i * .012));
    noise(x, o, t + .3, { freq: 7000, type: 'highpass', peak: .07, attack: .14, decay: 1.1 });
  } },
  'message-sent': { gain: 1.001, play: (x, o, t, r) => cue2(x, o, t, [['s', 0, 900, 2200, .1, .08], ['n', .05, 'B4', 'D5', .06, .3], ['n', .1, 'F#5', 0, .2, .28]], r, 'soft') },
  'thinking': { gain: 1.154, play: (x, o, t, r) => {
    const l = lp6(x, o, t, 1400 * r);
    [0, 7, -6].forEach((d, i) => tone(x, l, t, { f: [392, 587, 784][i] * r, detune: d, peak: .09, attack: .22, decay: .55 }));
    noise(x, l, t, { freq: 2400 * r, q: .7, peak: .025, attack: .2, decay: .4 });
  } },
  'delete': { gain: 3.916, play: (x, o, t, r) => {         // a quick downward swipe and a soft stop
    whoosh(x, o, t, { f1: 2200 * r, f2: 600, dur: .1, peak: .14, rise: .3 }); hit(x, o, t + .1, { type: 'lowpass', f: 800, q: 1, peak: .2, decay: .015 });
  } },
};

let output;

/** @param {AudioContext} context
 *  @param {keyof typeof SOUNDS} name */
export function playCue(context, name) {
  if (output?.context !== context) output = chain(context);
  const sound = SOUNDS[name];
  const voice = context.createGain();
  voice.gain.value = sound.gain;
  voice.connect(output);
  sound.play(context, voice, context.currentTime + 0.005, 1);
}
