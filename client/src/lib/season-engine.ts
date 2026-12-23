import type { Scene } from "@/data/season";

/*
 * Draws the seasonal scene on one canvas behind the page. The page's own cards are the scenery:
 * snow, petals and leaves land on their top edges, rain splashes there, diyas stand there.
 * The canvas scrolls with the page, so nothing has to be redrawn to follow a scroll.
 * Nothing runs while the tab is hidden, the canvas is off screen, or a section or dialog is open.
 */

interface Ledge {
  el: Element;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  pile: Float32Array;
  clear: boolean;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  rot: number;
  spin: number;
  t: number;
  img: number;
  rest: number;
  pass: boolean;
  ledge: Ledge | null;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  g: number;
  drag: number;
  streak: boolean;
}
interface Puff {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  img: number;
}
interface Hanging {
  px: number;
  py: number;
  len: number;
  a: number;
  v: number;
  kind: number;
  color: number;
  t: number;
}
interface Kite {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  c: number;
  s: number;
}

const STEP = 6; // px between snow heights
const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]) => a[(Math.random() * a.length) | 0]!;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Smooth, repeatable bumps, so a card's snow has the same shape every time it regrows. */
const bumps = (x: number) =>
  (Math.sin(x * 0.021) +
    Math.sin(x * 0.047 + 1.7) * 0.6 +
    Math.sin(x * 0.113 + 0.4) * 0.25) /
  1.85;

const BULBS = ["#ff5a5f", "#ffc24b", "#4fd18b", "#5aa9ff", "#ff8ad1"];
const FIRE = ["#ffd166", "#ff7a59", "#7cc4ff", "#b79bff", "#6fe3a5", "#ff8fc7"];
const GULAL = [
  "#ff3d8b",
  "#ffb300",
  "#23c16b",
  "#3d8bff",
  "#a24dff",
  "#ff6a2b",
];
const TRICOLOUR = ["#ff9933", "#f4f6fb", "#1f9d4c"];
const KITES = [
  ["#ff5a5f", "#ffd166"],
  ["#3d8bff", "#ffffff"],
  ["#23c16b", "#ffe08a"],
  ["#a24dff", "#ff8ad1"],
] as const;

type Ctx = CanvasRenderingContext2D;
export interface SeasonOptions {
  canvas: HTMLCanvasElement;
  scene: Scene;
  ledges: () => Iterable<Element>;
  frame?: () => Element | null;
}

export function startSeason({
  canvas,
  scene,
  ledges: findLedges,
  frame,
}: SeasonOptions): () => void {
  const c = canvas.getContext("2d");
  if (!c) return () => {};
  // The box the scene fills. The canvas is sized by hand inside it (see resize).
  const box = canvas.parentElement ?? canvas;
  const root = document.documentElement;
  const { weather, festival } = scene;
  const strength = scene.strength === "soft" ? 0.5 : 1;
  const tricolour = festival === "republic" || festival === "independence";
  // What tumbles down: petals and leaves from the weather, coloured petals or confetti from the festival.
  const tumbling =
    weather === "petals" ||
    weather === "leaves" ||
    tricolour ||
    festival === "newyear";

  let W = 0,
    H = 0,
    dpr = 1,
    dark = root.classList.contains("dark"),
    quality = 1;
  let left = 0,
    right = 0,
    top = 0, // the page frame, where garlands hang
    hungW = 0; // the frame's width when the garland was last strung
  let ledges: Ledge[] = [];
  let flakes: Bit[] = [],
    drops: Bit[] = [],
    motes: Bit[] = [],
    tumble: Bit[] = [];
  let sparks: Spark[] = [],
    puffs: Puff[] = [],
    hanging: Hanging[] = [],
    pins: number[] = [],
    kites: Kite[] = [];
  let raf = 0,
    last = 0,
    age = 0,
    timer = 1,
    slow = 0,
    onScreen = true,
    stopped = false;
  const ptr = {
    cx: 0,
    cy: 0,
    x: -999,
    y: -999,
    vx: 0,
    vy: 0,
    seen: -9,
    moved: false,
    mouse: false,
  };

  /* ---------- pictures, drawn once per theme ---------- */

  function sprite(size: number, draw: (g: Ctx) => void) {
    const s = document.createElement("canvas");
    s.width = s.height = Math.ceil(size * 2);
    const g = s.getContext("2d")!;
    g.scale(2, 2);
    g.translate(size / 2, size / 2);
    draw(g);
    return Object.assign(s, { size });
  }
  type Sprite = ReturnType<typeof sprite>;
  const glow = (color: string, size: number, mid = 0.35) =>
    sprite(size, (g) => {
      const r = g.createRadialGradient(0, 0, 0, 0, 0, size / 2);
      r.addColorStop(0, color);
      r.addColorStop(mid, color + "66");
      r.addColorStop(1, color + "00");
      g.fillStyle = r;
      g.fillRect(-size / 2, -size / 2, size, size);
    });
  const petal = (a: string, b: string, edge?: string) =>
    sprite(18, (g) => {
      const l = g.createLinearGradient(0, -8, 0, 8);
      l.addColorStop(0, a);
      l.addColorStop(1, b);
      g.beginPath();
      g.moveTo(0, 8);
      g.bezierCurveTo(-8, 3, -6.5, -6, -2, -7.5);
      g.lineTo(0, -5.6);
      g.lineTo(2, -7.5);
      g.bezierCurveTo(6.5, -6, 8, 3, 0, 8);
      g.fillStyle = l;
      g.fill();
      if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = 0.7;
        g.stroke();
      }
    });
  const leaf = (a: string, b: string) =>
    sprite(26, (g) => {
      const l = g.createLinearGradient(-8, -10, 8, 10);
      l.addColorStop(0, a);
      l.addColorStop(1, b);
      g.beginPath();
      g.moveTo(0, -11);
      g.bezierCurveTo(8, -6, 8, 4, 0, 9);
      g.bezierCurveTo(-8, 4, -8, -6, 0, -11);
      g.fillStyle = l;
      g.fill();
      g.strokeStyle = "rgb(70 25 0 / 0.35)";
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(0, -8);
      g.lineTo(0, 12);
      for (const y of [-4, 0, 4]) {
        g.moveTo(0, y);
        g.lineTo(4, y - 3);
        g.moveTo(0, y);
        g.lineTo(-4, y - 3);
      }
      g.stroke();
    });
  const flake = (color: string) =>
    sprite(16, (g) => {
      g.strokeStyle = color;
      g.lineWidth = 1.1;
      g.lineCap = "round";
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        g.rotate(TAU / 6);
        g.moveTo(0, 0);
        g.lineTo(0, -7);
        g.moveTo(-2, -6);
        g.lineTo(0, -4.2);
        g.lineTo(2, -6);
      }
      g.stroke();
    });
  const seed = (color: string) =>
    sprite(24, (g) => {
      g.strokeStyle = color;
      g.lineWidth = 0.8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(0, 9);
      g.lineTo(0, 0);
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.26;
        g.moveTo(0, 0);
        g.lineTo(Math.sin(a) * 9, -Math.cos(a) * 9);
      }
      g.stroke();
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(0, 9, 1.1, 2.2, 0, 0, TAU);
      g.fill();
    });
  const confetti = (color: string) =>
    sprite(12, (g) => {
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(-2.5, -4, 5, 8, 1.2);
      g.fill();
    });

  let art: {
    flake: Sprite;
    mote: Sprite;
    tumble: Sprite[];
    puffs: Sprite[];
    bulbs: Sprite[];
    flame: Sprite;
  };
  function paint() {
    dark = root.classList.contains("dark");
    const white = dark ? "#f2f5fb" : "#8fa6d8";
    art = {
      flake: flake(white),
      mote: dark ? glow("#e6ff8a", 44, 0.14) : seed("#8b93a8"),
      tumble: tricolour
        ? TRICOLOUR.map((x) =>
            petal(x, x, x === "#f4f6fb" && !dark ? "#a9b3c9" : undefined),
          )
        : festival === "newyear"
          ? FIRE.map(confetti)
          : weather === "leaves"
            ? [
                leaf("#f6a21a", "#d9480f"),
                leaf("#e8590c", "#a61e4d"),
                leaf("#ffd43b", "#e67700"),
              ]
            : [
                petal("#ffd3e2", "#ff8fb4"),
                petal("#ffe4ec", "#ffa9c6"),
                petal("#ffc2d6", "#f472a0"),
              ],
      puffs: festival === "holi" ? GULAL.map((x) => glow(x, 160, 0.5)) : [],
      bulbs: festival === "christmas" ? BULBS.map((x) => glow(x, 44, 0.2)) : [],
      flame: glow("#ffb347", 90, 0.18),
    };
  }

  /* ---------- the page: its frame and cards ---------- */

  /** How far below a card's top edge its rounded corner is, `dx` in from either side. */
  const corner = (l: Ledge, dx: number) => {
    const d = l.r - Math.min(dx, l.w - dx);
    return d > 0 ? l.r - Math.sqrt(Math.max(0, l.r * l.r - d * d)) : 0;
  };
  const snowTarget = (l: Ledge, i: number) => {
    const dx = i * STEP,
      edge = Math.min(dx, l.w - dx);
    return (6.5 + bumps(l.x + dx) * 4.5) * clamp((edge - 3) / 22, 0, 1);
  };

  function measure() {
    const box = canvas.getBoundingClientRect();
    for (const l of ledges) if (!l.el.isConnected) cardSize.unobserve(l.el);
    const kept = new Map(ledges.map((l) => [l.el, l]));
    const next: Ledge[] = [];
    for (const el of findLedges()) {
      const b = el.getBoundingClientRect();
      const y = b.top - box.top;
      if (b.width < 90 || y < 30 || y > H - 30) continue;
      const old = kept.get(el),
        n = Math.ceil(b.width / STEP) + 1;
      const l: Ledge = old ?? {
        el,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
        pile: new Float32Array(n),
        clear: true,
      };
      if (l.pile.length !== n) {
        const p = new Float32Array(n);
        for (let i = 0; i < n; i++)
          p[i] = l.pile[Math.min(i, l.pile.length - 1)] ?? 0;
        l.pile = p;
      }
      const ox = l.x,
        ow = l.w;
      l.x = b.left - box.left;
      l.y = y;
      l.w = b.width;
      l.h = b.height;
      // Petals resting on a card ride along when it moves or stretches.
      if (old && ow && (ox !== l.x || ow !== l.w))
        for (const t of tumble)
          if (t.ledge === l) t.x = l.x + (t.x - ox) * (l.w / ow);
      if (!old) cardSize.observe(el);
      next.push(l);
    }
    // A diya needs room above it: not under another card.
    for (const l of next)
      l.clear = !next.some(
        (o) =>
          o !== l &&
          o.x < l.x + l.w &&
          o.x + o.w > l.x &&
          o.y < l.y &&
          o.y + o.h > l.y - 40,
      );
    ledges = next;
    for (const b of tumble)
      if (b.ledge && !next.includes(b.ledge)) {
        b.ledge = null;
        b.rest = 0;
      }

    const f = frame?.()?.getBoundingClientRect();
    const l2 = f?.width ? f.left - box.left : 0,
      r2 = f?.width ? f.right - box.left : W,
      t2 = f?.width ? 12 : 0;
    if (t2 !== top || !hanging.length) {
      left = l2;
      right = r2;
      top = t2;
      hang();
    } else if (Math.abs(l2 - left) > 0.5 || Math.abs(r2 - right) > 0.5) {
      // The frame is sliding (side menu, Lee's pane): stretch the garland with it, every frame,
      // rather than stringing a new one. It is restrung once the frame settles, if it must.
      const k = (r2 - l2) / (right - left || 1);
      for (const h of hanging) h.px = l2 + (h.px - left) * k;
      for (let i = 0; i < pins.length; i++)
        pins[i] = l2 + (pins[i]! - left) * k;
      left = l2;
      right = r2;
    }
  }

  /*
   * The side menu and Lee's pane slide the page's width over ~0.4s, so this runs on every frame
   * of that. It must stay cheap: the canvas is only reallocated when it has to grow (in 256px
   * steps, clipped by .season), and the pieces already on stage are stretched to the new width
   * instead of being thrown away and scattered again.
   */
  function resize() {
    const w = box.clientWidth,
      h = box.clientHeight;
    const d = quality < 1 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h || (w === W && h === H && d === dpr)) return;
    const was = W;
    W = w;
    H = h;
    const bw = Math.ceil(w / 256) * 256,
      bh = Math.ceil(h / 256) * 256;
    if (d !== dpr || bw * d > canvas.width || bh * d > canvas.height) {
      dpr = d;
      canvas.width = bw * d;
      canvas.height = bh * d;
      canvas.style.width = `${bw}px`;
      canvas.style.height = `${bh}px`;
    }
    if (!was) fill();
    else if (w !== was) stretch(w / was);
    follow();
  }
  /** Keeps what is on stage in place relative to the page's new width. */
  function stretch(k: number) {
    for (const list of [flakes, drops, motes, tumble])
      for (const b of list) if (!b.ledge) b.x *= k;
    for (const kt of kites) {
      kt.hx *= k;
      kt.x *= k;
    }
  }
  /** The layout is moving: read the cards every frame for a moment, so the scene keeps up. */
  let settleAt = 0;
  const follow = (s = 0.35) => {
    settleAt = Math.max(settleAt, age + s);
  };
  const cardSize = new ResizeObserver(() => follow());
  let seenFrame = "";

  /* ---------- who is on stage ---------- */

  const amount = (n: number) =>
    Math.round(n * clamp((W * H) / 1_300_000, 0.25, 1.6) * strength * quality);
  const bit = (over: Partial<Bit> = {}): Bit => ({
    x: rnd(0, W),
    y: rnd(-20, H),
    vx: 0,
    vy: 0,
    z: Math.random(),
    rot: rnd(0, TAU),
    spin: rnd(-1, 1),
    t: rnd(0, 100),
    img: (Math.random() * 60) | 0,
    rest: 0,
    pass: Math.random() < 0.3,
    ledge: null,
    ...over,
  });
  const many = (n: number) => Array.from({ length: n }, () => bit());

  function fill() {
    flakes = weather === "snow" ? many(amount(95)) : [];
    drops = weather === "rain" ? many(amount(180)) : [];
    motes = weather === "summer" ? many(amount(dark ? 48 : 26)) : [];
    tumble = tumbling ? many(amount(festival === "newyear" ? 22 : 44)) : [];
    const n = festival === "sankranti" ? (W < 640 ? 2 : 4) : 0;
    kites = Array.from({ length: n }, (_, i) => {
      const hx = W * (W < 640 ? 0.55 + i * 0.3 : 0.62 + i * 0.1),
        hy = 120 + ((i * 83) % 170);
      return {
        hx,
        hy,
        x: hx,
        y: hy,
        vx: 0,
        vy: 0,
        t: i * 9,
        c: i,
        s: 1 - (i % 3) * 0.18,
      };
    });
  }

  /** The garland, or Eid's lanterns, along the top of the page. */
  function hang() {
    hanging = [];
    pins = [];
    const w = right - left;
    hungW = w;
    const item = (
      px: number,
      py: number,
      len: number,
      kind: number,
      color: number,
    ) => hanging.push({ px, py, len, a: 0, v: 0, kind, color, t: rnd(0, 9) });
    if (festival === "eid") {
      const n = clamp(Math.round(w / 95), 4, 14),
        reach = W < 640 ? 0.45 : 1;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        item(
          left + w * u,
          top,
          (u > 0.62
            ? 92 + ((i * 37) % 40)
            : W < 640
              ? 40 + ((i * 37) % 40)
              : 5) * reach,
          u < 0.62 && W >= 640 ? 0 : i === Math.round(n * 0.78) ? 2 : i % 2,
          i,
        );
      }
    } else if (festival === "christmas" || festival === "diwali") {
      const spans = Math.max(2, Math.round(w / 230)),
        gap = festival === "diwali" ? 11 : 30;
      for (let i = 0; i <= spans; i++) pins.push(left + (w * i) / spans);
      for (let i = 0; i < spans; i++) {
        const a = pins[i]!,
          b = pins[i + 1]!,
          n = Math.round((b - a) / gap);
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n;
          item(
            a + (b - a) * u,
            top + sag(u),
            festival === "diwali" ? 3 : 6,
            0,
            k + i,
          );
        }
      }
    }
  }
  const sag = (u: number) => 4 * 17 * u * (1 - u);

  /* ---------- effects ---------- */

  function spark(
    x: number,
    y: number,
    vx: number,
    vy: number,
    max: number,
    size: number,
    color: string,
    g = 300,
    drag = 1,
    streak = false,
  ) {
    if (sparks.length < 420)
      sparks.push({ x, y, vx, vy, life: 0, max, size, color, g, drag, streak });
  }
  function firework(x: number, y: number, big = 1) {
    const a = pick(FIRE),
      b = pick(FIRE),
      n = Math.round(46 * big * quality);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU,
        v = (i % 2 ? 210 : 130) * big * rnd(0.85, 1.1);
      spark(
        x,
        y,
        Math.cos(t) * v,
        Math.sin(t) * v,
        rnd(0.9, 1.5),
        1.7,
        i % 2 ? a : b,
        70,
        2.1,
        true,
      );
    }
  }
  function puff(x: number, y: number, r: number, max: number) {
    if (puffs.length < 26)
      puffs.push({
        x,
        y,
        r,
        life: 0,
        max,
        img: (Math.random() * GULAL.length) | 0,
      });
  }
  /** Push everything loose away from a point. */
  function gust(x: number, y: number, r: number, power: number) {
    for (const b of [...flakes, ...tumble, ...motes]) {
      const dx = b.x - x,
        dy = b.y - y,
        d = Math.hypot(dx, dy) || 1;
      if (d < r) {
        const f = (1 - d / r) * power;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f - f * 0.3;
        if (b.rest) {
          b.rest = 0;
          b.ledge = null;
        }
      }
    }
  }
  function sweep(l: Ledge, x: number, dir: number) {
    const from = Math.max(0, Math.floor((x - l.x - 24) / STEP)),
      to = Math.min(l.pile.length - 1, Math.ceil((x - l.x + 24) / STEP));
    for (let i = from; i <= to; i++) {
      const h = l.pile[i]!;
      if (h < 1.5) continue;
      l.pile[i] = h * 0.45;
      if (Math.random() < 0.7)
        spark(
          l.x + i * STEP,
          l.y - h,
          dir * rnd(20, 150),
          rnd(-130, -30),
          rnd(0.5, 1),
          rnd(0.8, 2),
          snowInk(),
          260,
          1.2,
        );
    }
  }
  const snowInk = () => (dark ? "#f2f5fb" : "#9db2e0");

  /* ---------- the pointer ---------- */

  const onMove = (e: PointerEvent) => {
    ptr.cx = e.clientX;
    ptr.cy = e.clientY;
    ptr.moved = true;
    ptr.mouse = e.pointerType === "mouse";
  };
  const onDown = (e: PointerEvent) => {
    // Only on empty space: a click on a control or a card is for that control.
    if (
      !raf ||
      (e.target as Element | null)?.closest?.(
        "button, a, input, textarea, select, label, [role], .glass, .widget, .stat-card, .app-side",
      )
    )
      return;
    const box = canvas.getBoundingClientRect(),
      x = e.clientX - box.left,
      y = e.clientY - box.top;
    if (x < 0 || y < 0 || x > W || y > H) return;
    gust(x, y, 220, 260);
    if (festival === "newyear" || festival === "diwali") firework(x, y, 1.15);
    else if (festival === "holi") {
      for (let i = 0; i < 5; i++)
        puff(x + rnd(-60, 60), y + rnd(-50, 50), rnd(70, 150), rnd(1.6, 2.6));
      for (let i = 0; i < 40; i++) {
        const a = rnd(0, TAU),
          v = rnd(40, 300);
        spark(
          x,
          y,
          Math.cos(a) * v,
          Math.sin(a) * v,
          rnd(0.6, 1.3),
          rnd(1, 2.6),
          pick(GULAL),
          160,
          2.2,
        );
      }
    } else if (weather || tricolour)
      for (let i = 0; i < 18; i++) {
        const a = rnd(0, TAU),
          v = rnd(40, 190);
        spark(
          x,
          y,
          Math.cos(a) * v,
          Math.sin(a) * v - 40,
          rnd(0.5, 1),
          rnd(0.8, 2),
          tricolour
            ? pick(TRICOLOUR)
            : weather === "petals"
              ? "#ff9dbd"
              : weather === "leaves"
                ? "#f08c2e"
                : weather === "summer"
                  ? dark
                    ? "#e6ff8a"
                    : "#aab1c4"
                  : snowInk(),
          220,
          1.6,
        );
      }
  };

  function pointer(dt: number) {
    if (!ptr.moved) {
      ptr.vx *= 0.85;
      ptr.vy *= 0.85;
      return;
    }
    ptr.moved = false;
    const box = canvas.getBoundingClientRect(),
      x = ptr.cx - box.left,
      y = ptr.cy - box.top;
    if (age - ptr.seen < 0.5) {
      ptr.vx = clamp((x - ptr.x) / dt, -1600, 1600);
      ptr.vy = clamp((y - ptr.y) / dt, -1600, 1600);
    }
    ptr.x = x;
    ptr.y = y;
    ptr.seen = age;
    const speed = Math.hypot(ptr.vx, ptr.vy);
    if (weather === "snow" && speed > 60)
      for (const l of ledges)
        if (Math.abs(y - l.y) < 22 && x > l.x && x < l.x + l.w)
          sweep(l, x, Math.sign(ptr.vx) || 1);
    if (festival === "holi" && speed > 500 && Math.random() < 0.25)
      puff(x, y, rnd(26, 50), 1.1);
    for (const h of hanging)
      if (Math.hypot(h.px - x, h.py + h.len - y) < 46)
        h.v += clamp(ptr.vx * 0.004, -3, 3);
  }
  const nearPointer = () => age - ptr.seen < 4;
  /** Wind from the moving pointer, for anything floating. */
  function wind(b: Bit, dt: number, k: number) {
    if (age - ptr.seen > 0.3) return;
    const d = Math.hypot(b.x - ptr.x, b.y - ptr.y);
    if (d < 120) {
      const f = (1 - d / 120) * k * dt;
      b.vx += ptr.vx * f;
      b.vy += ptr.vy * f;
    }
  }

  /* ---------- one frame ---------- */

  const fadeOut = (y: number) =>
    clamp((H - y) / 140, 0, 1) * clamp((y + 10) / 30, 0, 1);
  /** Cards are slightly see-through, so what drifts behind one isn't drawn: text stays clean. */
  const behind = (x: number, y: number) =>
    ledges.some(
      (l) => x > l.x && x < l.x + l.w && y > l.y + 2 && y < l.y + l.h,
    );
  const shade = (b: Bit) => (behind(b.x, b.y) ? 0 : fadeOut(b.y));
  const landing = (x: number, y0: number, y1: number) => {
    for (const l of ledges)
      if (x > l.x + 8 && x < l.x + l.w - 8) {
        const y = l.y + corner(l, x - l.x);
        if (y0 < y && y1 >= y) return l;
      }
    return null;
  };
  const stamp = (
    s: Sprite,
    x: number,
    y: number,
    rot: number,
    sx: number,
    sy: number,
    alpha: number,
  ) => {
    if (alpha <= 0.01) return;
    c!.globalAlpha = alpha;
    const co = Math.cos(rot),
      si = Math.sin(rot);
    c!.setTransform(
      dpr * co * sx,
      dpr * si * sx,
      -dpr * si * sy,
      dpr * co * sy,
      dpr * x,
      dpr * y,
    );
    c!.drawImage(s, -s.size / 2, -s.size / 2, s.size, s.size);
  };
  const plain = () => {
    c!.setTransform(dpr, 0, 0, dpr, 0, 0);
    c!.globalAlpha = 1;
  };

  function snow(dt: number) {
    c!.fillStyle = snowInk();
    for (const b of flakes) {
      b.t += dt;
      wind(b, dt, 1.6);
      const fall = 16 + b.z * 34;
      b.vx += (Math.sin(b.t * 0.7) * 10 - b.vx) * dt * 1.4;
      b.vy += (fall - b.vy) * dt * 1.8;
      const y0 = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt * 0.6;
      const l = b.pass ? null : landing(b.x, y0, b.y);
      if (l) {
        const i = Math.round((b.x - l.x) / STEP);
        for (let k = -2; k <= 2; k++)
          if (l.pile[i + k] !== undefined)
            l.pile[i + k] = Math.min(
              13,
              l.pile[i + k]! +
                (0.7 - Math.abs(k) * 0.2) *
                  clamp(snowTarget(l, i + k) / 6, 0, 1),
            );
      }
      if (l || b.y > H + 10 || b.x < -30 || b.x > W + 30) {
        b.x = rnd(0, W);
        b.y = rnd(-30, -5);
        b.vx = 0;
        b.pass = Math.random() < 0.3;
        continue;
      }
      const a = shade(b) * (0.35 + b.z * 0.6);
      if (b.img % 4 === 0)
        stamp(
          art.flake,
          b.x,
          b.y,
          b.rot,
          0.55 + b.z * 0.5,
          0.55 + b.z * 0.5,
          a,
        );
      else {
        plain();
        c!.globalAlpha = a;
        c!.beginPath();
        c!.arc(b.x, b.y, 0.7 + b.z * 1.1, 0, TAU);
        c!.fill();
      }
    }
    plain();
    // Snow lying on the cards. It is drawn a little below the edge too; the card covers that part.
    const grow = age < 5 ? 0.9 : 0.06;
    for (const l of ledges) {
      const n = l.pile.length,
        p = l.pile;
      for (let i = 0; i < n; i++) {
        p[i] = p[i]! + (snowTarget(l, i) - p[i]!) * dt * grow;
        if (i && i < n - 1)
          p[i] =
            p[i]! + ((p[i - 1]! + p[i + 1]!) / 2 - p[i]!) * Math.min(1, dt * 2);
      }
      const X = (i: number) => l.x + Math.min(i * STEP, l.w),
        Y = (i: number) => l.y + corner(l, Math.min(i * STEP, l.w));
      const sky = c!.createLinearGradient(0, l.y - 11, 0, l.y + 3);
      sky.addColorStop(0, dark ? "#ffffff" : "#f3f7ff");
      sky.addColorStop(1, dark ? "#c9d5ec" : "#bccdf0");
      c!.beginPath();
      c!.moveTo(X(1), Y(1) + 1.5);
      for (let i = 1; i < n - 1; i++) {
        const y = Y(i) - p[i]!,
          y2 = Y(i + 1) - p[i + 1]!;
        c!.quadraticCurveTo(X(i), y, (X(i) + X(i + 1)) / 2, (y + y2) / 2);
      }
      c!.lineTo(X(n - 2), Y(n - 2) + 1.5);
      if (!dark) {
        c!.strokeStyle = "#9fb4e2";
        c!.lineWidth = 1;
        c!.stroke();
      }
      for (let i = n - 2; i > 0; i--) c!.lineTo(X(i), Y(i) + 1.5);
      c!.fillStyle = sky;
      c!.globalAlpha = 0.95;
      c!.fill();
      c!.globalAlpha = 1;
    }
  }

  function rain(dt: number) {
    c!.lineCap = "round";
    c!.strokeStyle = dark ? "#a9c8ff" : "#5f86cf";
    const cover = ptr.mouse && nearPointer(),
      R = 58;
    for (const b of drops) {
      const v = 520 + b.z * 380,
        slant = 0.1,
        y0 = b.y;
      b.x += v * slant * dt;
      b.y += v * dt;
      let hit = false;
      if (cover) {
        const dx = b.x - ptr.x,
          dy = b.y - ptr.y;
        if (Math.abs(dx) < R && dy > -R && y0 - ptr.y < 10) {
          const edge = -Math.sqrt(R * R - dx * dx);
          if (dy >= edge && y0 - ptr.y < edge + 30) {
            hit = true;
            if (Math.random() < 0.6)
              spark(
                b.x,
                ptr.y + edge,
                (dx / R) * 130,
                rnd(-50, -10),
                0.4,
                1,
                dark ? "#cfe0ff" : "#6f93d6",
                520,
              );
          }
        }
      }
      if (!hit && !b.pass) {
        const l = landing(b.x, y0, b.y);
        if (l) {
          hit = true;
          const y = l.y + corner(l, b.x - l.x);
          for (let i = 0; i < 2; i++)
            spark(
              b.x,
              y - 1,
              rnd(-70, 70),
              rnd(-120, -50),
              0.35,
              rnd(0.7, 1.2),
              dark ? "#cfe0ff" : "#6f93d6",
              620,
            );
        }
      }
      if (hit || b.y > H) {
        b.y = rnd(-120, -10);
        b.x = rnd(-60, W);
        b.pass = Math.random() < 0.3;
        continue;
      }
      const len = 9 + b.z * 13;
      c!.globalAlpha = shade(b) * (0.22 + b.z * 0.4);
      c!.lineWidth = 0.7 + b.z * 0.7;
      c!.beginPath();
      c!.moveTo(b.x, b.y);
      c!.lineTo(b.x - len * slant, b.y - len);
      c!.stroke();
    }
    plain();
  }

  function summer(dt: number) {
    if (dark) c!.globalCompositeOperation = "lighter";
    for (const b of motes) {
      b.t += dt;
      wind(b, dt, dark ? 0.7 : 2);
      const goalX = dark
          ? Math.sin(b.t * 0.5 + b.img) * 22
          : 16 + Math.sin(b.t * 0.6) * 10,
        goalY = dark
          ? Math.cos(b.t * 0.4 + b.img * 2) * 16
          : -6 + Math.sin(b.t * 0.9 + b.img) * 9;
      b.vx += (goalX - b.vx) * dt;
      b.vy += (goalY - b.vy) * dt;
      // Fireflies are curious: a pointer that rests nearby draws them in.
      if (dark && nearPointer()) {
        const dx = ptr.x - b.x,
          dy = ptr.y - b.y,
          d = Math.hypot(dx, dy);
        if (d < 240 && d > 34) {
          b.vx += (dx / d) * 34 * dt;
          b.vy += (dy / d) * 34 * dt;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x > W + 20) b.x = -15;
      if (b.x < -20) b.x = W + 15;
      if (b.y < -20) b.y = H;
      if (b.y > H + 20) b.y = 0;
      const s = 0.6 + b.z * 0.6;
      stamp(
        art.mote,
        b.x,
        b.y,
        dark ? 0 : b.vx * 0.012 + Math.sin(b.t) * 0.15,
        s,
        s,
        shade(b) *
          (dark
            ? Math.max(0, Math.sin(b.t * 1.3 + b.img)) * 0.95
            : 0.3 + b.z * 0.4),
      );
    }
    c!.globalCompositeOperation = "source-over";
    plain();
  }

  function falling(dt: number) {
    const heavy = weather === "leaves",
      imgs = art.tumble;
    for (const b of tumble) {
      b.t += dt;
      wind(b, dt, heavy ? 1.5 : 2.2);
      if (b.ledge) {
        b.rest -= dt;
        if (b.rest <= 0 || Math.hypot(b.vx, b.vy) > 45) {
          b.ledge = null;
          b.pass = true;
          b.vy -= 25;
          b.vx += rnd(-20, 40);
        } else {
          b.vx *= 0.8;
          b.vy *= 0.8;
          b.y = b.ledge.y + corner(b.ledge, b.x - b.ledge.x) - 2.5;
          stamp(
            imgs[b.img % imgs.length]!,
            b.x,
            b.y,
            b.rot,
            0.32,
            0.6 + b.z * 0.4,
            Math.min(1, b.rest),
          );
          continue;
        }
      }
      const fall = (heavy ? 34 : 24) + b.z * 26;
      b.vx += (14 + Math.sin(b.t * 1.1 + b.img) * 32 - b.vx) * dt * 1.3;
      b.vy += (fall + Math.cos(b.t * 1.9) * 12 - b.vy) * dt * 1.6;
      const y0 = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += (b.spin + b.vx * 0.012) * dt;
      const l = b.pass ? null : landing(b.x, y0, b.y);
      if (l) {
        b.ledge = l;
        b.rest = rnd(5, 11);
        b.rot = rnd(-0.4, 0.4) + Math.PI / 2;
        b.vx = b.vy = 0;
        continue;
      }
      if (b.y > H + 20 || b.x < -40 || b.x > W + 40) {
        Object.assign(b, bit({ y: rnd(-60, -15) }));
        continue;
      }
      const s = 0.65 + b.z * 0.55;
      // Squashing one side reads as the petal turning over in the air.
      stamp(
        imgs[b.img % imgs.length]!,
        b.x,
        b.y,
        b.rot,
        s,
        s * (0.35 + 0.65 * Math.abs(Math.cos(b.t * 1.7))),
        shade(b) * (0.5 + b.z * 0.45),
      );
    }
    plain();
  }

  function garland(dt: number) {
    for (const h of hanging) {
      h.t += dt;
      h.v +=
        (-(festival === "eid" ? 9 : 26) * h.a + Math.sin(h.t * 0.9) * 0.25) *
        dt;
      h.v *= 1 - 1.1 * dt;
      h.a = clamp(h.a + h.v * dt, -0.9, 0.9);
    }
    if (pins.length) {
      c!.strokeStyle =
        festival === "diwali" ? "#5d8a3a" : dark ? "#3f6b52" : "#4d7f63";
      c!.lineWidth = 1.4;
      c!.beginPath();
      for (let i = 0; i < pins.length - 1; i++) {
        const a = pins[i]!,
          b = pins[i + 1]!;
        c!.moveTo(a, top);
        c!.quadraticCurveTo((a + b) / 2, top + 34, b, top);
      }
      c!.stroke();
    }
    for (const h of hanging) {
      const x = h.px + Math.sin(h.a) * h.len,
        y = h.py + Math.cos(h.a) * h.len;
      if (festival === "christmas") {
        const k = h.color % BULBS.length,
          on = 0.45 + 0.55 * Math.max(0, Math.sin(age * 1.6 + h.color * 1.3));
        stamp(art.bulbs[k]!, x, y + 3, 0, 1, 1, on * (dark ? 0.8 : 0.5));
        plain();
        c!.save();
        c!.translate(h.px, h.py);
        c!.rotate(-h.a);
        c!.fillStyle = dark ? "#33503f" : "#3c5f4a";
        c!.fillRect(-1.8, 0, 3.6, 4);
        c!.fillStyle = BULBS[k]!;
        c!.beginPath();
        c!.ellipse(0, 8.5, 3.3, 5, 0, 0, TAU);
        c!.fill();
        c!.fillStyle = `rgb(255 255 255 / ${0.25 + on * 0.5})`;
        c!.beginPath();
        c!.ellipse(-1, 7, 1, 1.8, 0, 0, TAU);
        c!.fill();
        c!.restore();
      } else if (festival === "diwali") {
        c!.fillStyle = h.color % 2 ? "#ff8a1f" : "#ffc02e";
        c!.beginPath();
        c!.arc(x, y, 5.6, 0, TAU);
        c!.fill();
        c!.fillStyle = h.color % 2 ? "#e4650c" : "#f29b0c";
        c!.beginPath();
        c!.arc(x, y, 2.4, 0, TAU);
        c!.fill();
      } else {
        c!.strokeStyle = dark
          ? "rgb(255 220 150 / 0.4)"
          : "rgb(150 110 40 / 0.45)";
        c!.lineWidth = 0.8;
        c!.beginPath();
        c!.moveTo(h.px, h.py);
        c!.lineTo(x, y);
        c!.stroke();
        if (h.kind !== 0) {
          stamp(
            art.flame,
            x,
            y + 9,
            0,
            h.kind === 2 ? 1.3 : 0.75,
            h.kind === 2 ? 1.3 : 0.75,
            (dark ? 0.5 : 0.35) + Math.sin(h.t * 2) * 0.08,
          );
          plain();
        }
        c!.save();
        c!.translate(x, y);
        c!.rotate(-h.a);
        c!.fillStyle = dark ? "#ffd98a" : "#d49a2a";
        if (h.kind === 2) {
          c!.beginPath();
          c!.arc(0, 16, 16, 0.55, TAU - 0.55);
          c!.arc(6, 16, 11.4, TAU - 0.82, 0.82, true);
          c!.closePath();
          c!.fill();
        } else if (h.kind === 1) {
          c!.beginPath();
          c!.moveTo(0, 0);
          c!.lineTo(5, 5);
          c!.lineTo(-5, 5);
          c!.closePath();
          c!.fill();
          c!.fillRect(-4, 20, 8, 2.4);
          c!.beginPath();
          c!.moveTo(-5, 5.8);
          c!.lineTo(5, 5.8);
          c!.lineTo(7, 12);
          c!.lineTo(4, 19.4);
          c!.lineTo(-4, 19.4);
          c!.lineTo(-7, 12);
          c!.closePath();
          c!.fillStyle = dark ? "#ffb84d" : "#f3ae3d";
          c!.fill();
          c!.strokeStyle = dark ? "#8a5a12" : "#9a6a1c";
          c!.lineWidth = 0.9;
          c!.moveTo(0, 5.8);
          c!.lineTo(0, 19.4);
          c!.stroke();
        } else {
          c!.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 2.6 : 6,
              a = (i / 10) * TAU - Math.PI / 2;
            c!.lineTo(Math.cos(a) * r, 6 + Math.sin(a) * r);
          }
          c!.closePath();
          c!.fill();
        }
        c!.restore();
      }
    }
  }

  function diyas() {
    // Only the top row: lower cards have a heading where the diyas would stand.
    const firstRow = Math.min(...ledges.map((l) => l.y));
    for (const l of ledges) {
      if (!l.clear || l.y > firstRow + 8) continue;
      for (const u of l.w > 520 ? [0.12, 0.5, 0.88] : [0.5]) {
        const x = l.x + l.w * u,
          y = l.y,
          flick =
            Math.sin(age * 11 + x) * 0.5 + Math.sin(age * 17 + x * 2) * 0.5;
        const near =
          age - ptr.seen < 1 && Math.hypot(ptr.x - x, ptr.y - y + 16) < 90
            ? clamp((x - ptr.x) / 90, -1, 1)
            : 0;
        const lean = near * 6 + flick * 0.8;
        stamp(
          art.flame,
          x,
          y - 15,
          0,
          1 + flick * 0.05,
          1 + flick * 0.05,
          dark ? 0.75 : 0.5,
        );
        plain();
        c!.fillStyle = "#ffb02e";
        c!.beginPath();
        c!.moveTo(x - 3.4, y - 11);
        c!.quadraticCurveTo(
          x - 4 + lean * 0.4,
          y - 17,
          x + lean,
          y - 25 - flick * 1.5,
        );
        c!.quadraticCurveTo(x + 4 + lean * 0.4, y - 17, x + 3.4, y - 11);
        c!.closePath();
        c!.fill();
        c!.fillStyle = "#fff3c4";
        c!.beginPath();
        c!.ellipse(x + lean * 0.2, y - 13.5, 1.5, 3.2, 0, 0, TAU);
        c!.fill();
        c!.fillStyle = "#b4532a";
        c!.beginPath();
        c!.moveTo(x - 13, y - 11);
        c!.quadraticCurveTo(x, y - 7.5, x + 13, y - 11);
        c!.quadraticCurveTo(x + 9, y + 1, x, y + 1);
        c!.quadraticCurveTo(x - 9, y + 1, x - 13, y - 11);
        c!.fill();
        c!.strokeStyle = "#f0b04f";
        c!.lineWidth = 1.2;
        c!.beginPath();
        c!.moveTo(x - 12, y - 10);
        c!.quadraticCurveTo(x, y - 6.5, x + 12, y - 10);
        c!.stroke();
        if (Math.random() < 0.012)
          spark(
            x + lean,
            y - 24,
            rnd(-8, 8),
            rnd(-46, -24),
            rnd(1, 2),
            1,
            "#ffc46b",
            -10,
            0.4,
          );
      }
    }
  }

  function flyKites(dt: number) {
    for (const k of kites) {
      k.t += dt;
      let gx = k.hx + Math.sin(k.t * 0.45) * 46,
        gy = k.hy + Math.sin(k.t * 0.8) * 24;
      if (nearPointer()) {
        const dx = k.x - ptr.x,
          dy = k.y - ptr.y,
          d = Math.hypot(dx, dy) || 1;
        if (d < 150) {
          gx += (dx / d) * (150 - d) * 1.6;
          gy += (dy / d) * (150 - d) * 1.6;
        }
      }
      k.vx += ((gx - k.x) * 5 - k.vx * 2.6) * dt;
      k.vy += ((gy - k.y) * 5 - k.vy * 2.6) * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      const [a, b] = KITES[k.c % KITES.length]!,
        tilt = clamp(k.vx * 0.006, -0.6, 0.6) + Math.sin(k.t * 0.9) * 0.12,
        s = 25 * k.s;
      // The string fades away below the kite, so it never crosses a card.
      const line = c!.createLinearGradient(0, k.y, 0, k.y + 140),
        ink = dark ? "255 255 255" : "40 50 80";
      line.addColorStop(0, `rgb(${ink} / 0.4)`);
      line.addColorStop(1, `rgb(${ink} / 0)`);
      c!.strokeStyle = line;
      c!.lineWidth = 0.8;
      c!.beginPath();
      c!.moveTo(k.x, k.y);
      c!.quadraticCurveTo(k.x - 14 - k.vx * 0.2, k.y + 90, k.x - 60, k.y + 150);
      c!.stroke();
      c!.save();
      c!.translate(k.x, k.y);
      c!.rotate(tilt);
      c!.fillStyle = a;
      c!.beginPath();
      c!.moveTo(0, -s);
      c!.lineTo(s, 0);
      c!.lineTo(0, s * 1.05);
      c!.lineTo(-s, 0);
      c!.closePath();
      c!.fill();
      c!.fillStyle = b;
      c!.beginPath();
      c!.moveTo(0, -s);
      c!.lineTo(s, 0);
      c!.lineTo(0, 0);
      c!.closePath();
      c!.moveTo(0, s * 1.05);
      c!.lineTo(-s, 0);
      c!.lineTo(0, 0);
      c!.closePath();
      c!.fill();
      if (!dark) {
        c!.strokeStyle = "rgb(40 50 80 / 0.25)";
        c!.beginPath();
        c!.moveTo(0, -s);
        c!.lineTo(s, 0);
        c!.lineTo(0, s * 1.05);
        c!.lineTo(-s, 0);
        c!.closePath();
        c!.stroke();
      }
      c!.restore();
      c!.strokeStyle = a;
      c!.lineWidth = 2;
      c!.lineCap = "round";
      c!.beginPath();
      const bx = k.x - Math.sin(tilt) * s,
        by = k.y + Math.cos(tilt) * s;
      c!.moveTo(bx, by);
      for (let i = 1; i <= 8; i++)
        c!.lineTo(
          bx + Math.sin(k.t * 3.4 - i * 0.7) * i * 0.9 - k.vx * 0.012 * i,
          by + i * 6 * k.s,
        );
      c!.stroke();
    }
  }

  function loose(dt: number) {
    if (puffs.length) {
      for (const p of puffs) {
        p.life += dt;
        const u = p.life / p.max,
          s = (p.r / 80) * (0.4 + 0.9 * (1 - (1 - Math.min(u, 1)) ** 3));
        stamp(
          art.puffs[p.img]!,
          p.x,
          p.y - u * 14,
          0,
          s,
          s,
          Math.sin(Math.min(u, 1) * Math.PI) ** 0.7 * (dark ? 0.42 : 0.5),
        );
      }
      puffs = puffs.filter((p) => p.life < p.max);
      plain();
    }
    if (!sparks.length) return;
    c!.lineCap = "round";
    for (const s of sparks) {
      s.life += dt;
      const k = Math.max(0, 1 - s.drag * dt);
      s.vx *= k;
      s.vy = s.vy * k + s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c!.globalAlpha = clamp((1 - s.life / s.max) * 1.4, 0, 1);
      if (s.streak) {
        c!.strokeStyle = s.color;
        c!.lineWidth = s.size;
        c!.beginPath();
        c!.moveTo(s.x, s.y);
        c!.lineTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05);
        c!.stroke();
      } else {
        c!.fillStyle = s.color;
        c!.beginPath();
        c!.arc(s.x, s.y, s.size, 0, TAU);
        c!.fill();
      }
    }
    sparks = sparks.filter((s) => s.life < s.max);
    plain();
  }

  function frameFn(now: number) {
    raf = requestAnimationFrame(frameFn);
    const gap = (now - last) / 1000;
    if (gap < 1 / 75) return; // 60 a second is plenty on a 120 Hz screen
    last = now;
    const dt = Math.min(gap, 1 / 24);
    age += dt;
    // A device that can't keep up gets a coarser canvas and fewer pieces, once.
    if (quality === 1 && age > 2) {
      slow = gap > 1 / 40 && gap < 0.3 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 50) {
        quality = 0.55;
        resize();
        fill();
      }
    }
    // The frame's edges move when the side menu folds or Lee's pane opens: follow them live.
    const f = frame?.()?.getBoundingClientRect(),
      key = f ? `${f.left}|${f.right}|${f.top}` : "";
    if (key !== seenFrame) {
      seenFrame = key;
      follow();
    }
    const moving = age < settleAt;
    if (moving || age > measured + 1.2) {
      measured = age;
      measure();
    }
    if (!moving && wasMoving && hanging.length) {
      const w = right - left;
      if (Math.abs(w - hungW) > hungW * 0.2) hang();
    }
    wasMoving = moving;
    pointer(dt);
    plain();
    c!.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    if (festival === "sankranti") flyKites(dt);
    if (hanging.length) garland(dt);
    if (weather === "snow") snow(dt);
    else if (weather === "rain") rain(dt);
    else if (weather === "summer") summer(dt);
    if (tumbling) falling(dt);
    if (festival === "diwali") diyas();
    timer -= dt;
    if (timer < 0 && festival === "newyear") {
      timer = rnd(2.4, 4.5) / strength;
      firework(
        rnd(W * 0.4, W * 0.95),
        rnd(70, Math.min(300, H * 0.4)),
        rnd(0.6, 1),
      );
    }
    if (timer < 0 && festival === "holi") {
      timer = rnd(0.7, 1.4) / strength;
      puff(rnd(W * 0.15, W), rnd(20, H * 0.75), rnd(60, 170), rnd(3, 5));
    }
    loose(dt);
  }
  let measured = 0,
    wasMoving = false;

  /* ---------- running only when it can be seen ---------- */

  function sync() {
    const run =
      !stopped &&
      onScreen &&
      !document.hidden &&
      !root.classList.contains("layer-open") &&
      (!root.classList.contains("sheet-open") ||
        !!canvas.closest(".sheet-panel"));
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frameFn);
    }
    if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  const onClass = new MutationObserver(() => {
    if (root.classList.contains("dark") !== dark) paint();
    sync();
  });
  const onSize = new ResizeObserver(() => resize());
  // Layout transitions (the menu's and Lee's gutters) start here: follow the cards right away.
  const onShift = (e: TransitionEvent) => {
    if (e.target === root) follow(0.6);
  };
  const onSeen = new IntersectionObserver(([e]) => {
    onScreen = !!e?.isIntersecting;
    sync();
  });

  paint();
  resize();
  onClass.observe(root, { attributes: true, attributeFilter: ["class"] });
  onSize.observe(box);
  onSeen.observe(box);
  root.addEventListener("transitionrun", onShift);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  document.addEventListener("visibilitychange", sync);
  sync();

  return () => {
    stopped = true;
    sync();
    onClass.disconnect();
    onSize.disconnect();
    onSeen.disconnect();
    cardSize.disconnect();
    root.removeEventListener("transitionrun", onShift);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    document.removeEventListener("visibilitychange", sync);
  };
}
