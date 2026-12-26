import { useId } from "react";
import { SeasonDot, SeasonOutfit, SeasonTail, TailBurst, useLogoSeason } from "./SeasonLogo";

/*
 * Quicklee brand kit: Lee the pixel squirrel, the pixel wordmark and the lockup.
 * Concept and rules: BRAND.md. Spec for product use: DESIGN_SYSTEM.md §18.
 *
 * Lee is drawn on the logo's own 10-unit grid (viewBox 190×170, the same paths as
 * public/brand/quicklee-icon.svg). Moods change only the eyes (the pupils move inside a
 * 2×2 eye) plus a few extra pixels (thinking dots, Zz, sparkles, speed lines), so the
 * silhouette always reads as the logo. All motion is CSS in the "Lee" block of
 * styles.css: transform/opacity only, stepped so the pixels stay square, and off under
 * reduced motion. The default finish is glossy (GlossDefs); `flat` gives the crisp original.
 */

export type LeeMood = "idle" | "hello" | "dash" | "thinking" | "searching" | "done" | "celebrate" | "snoozing" | "oops";

/** The tail and body exactly as in the logo SVG (the left ear is split out as EARS so it can twitch). The body has holes for eyes, nose, tooth and belly. */
const TAIL = "M120 10h40v10h-40zM110 20h70v10h-70zM100 30h40v10h-40zM150 30h30v10h-30zM100 40h30v10h-30zM160 40h20v10h-20zM100 50h30v10h-30zM170 50h10v10h-10zM110 60h30v10h-30zM110 70h40v10h-40zM120 80h40v10h-40zM120 90h50v10h-50zM120 100h40v10h-40zM120 110h50v10h-50zM110 120h50v10h-50zM100 130h40v10h-40zM100 140h20v10h-20z";
const BODY = "M70 30h10v10h-10zM60 40h20v10h-20zM10 50h80v10h-80zM10 60h90v10h-90zM10 70h10v10h-10zM40 70h30v10h-30zM90 70h10v10h-10zM10 80h10v10h-10zM40 80h30v10h-30zM90 80h10v10h-10zM10 90h40v10h-40zM60 90h40v10h-40zM20 100h30v10h-30zM60 100h30v10h-30zM30 110h60v10h-60zM20 120h20v10h-20zM80 120h20v10h-20zM20 130h20v10h-20zM80 130h20v10h-20zM20 140h20v10h-20zM80 140h20v10h-20zM30 150h20v10h-20zM70 150h20v10h-20z";
const BELLY = "M40 120h40v30h-40z";
const EARS = "M20 30h10v10h-10zM20 40h20v10h-20z"; // left ear, twitches in "hello"
const BRAND = { spark: "#E2FF7A", lime: "#7FD65C", mint: "#7CF5B0", emerald: "#0E9F6E", belly: "#E6FFC7", ink: "#06140C" };

/** Where each pupil sits inside its 2×2 eye (0/10 offsets), per mood. Logo default: top-right. */
const PUPILS: Record<LeeMood, [number, number] | "happy" | "closed"> = {
  idle: [10, 0], hello: [10, 0], dash: [0, 0], thinking: [0, 0], searching: [0, 10],
  done: "happy", celebrate: "happy", snoozing: "closed", oops: [0, 10],
};
const EYES = [20, 70] as const; // x of the left and right eye; both at y 70

const safe = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "");

/**
 * The glossy finish for large sizes: each part is its own soft, rounded tile with a
 * top-left highlight and the pupils get a catch-light. No glow. Pure SVG filters on the
 * same pixel grid, so every mood still works. Below 48px Lee is drawn flat (crisp pixels),
 * which reads far better small; `flat` forces either way.
 */
function GlossDefs({ uid }: { uid: string }) {
  return (
    <>
      <filter id={`qk-gl-${uid}`} filterUnits="userSpaceOnUse" x="-20" y="-20" width="230" height="210" colorInterpolationFilters="sRGB">
        {/* round the pixel corners: blur the shape, then re-sharpen its edge */}
        <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b" />
        <feComponentTransfer in="b" result="m"><feFuncA type="linear" slope="3.2" intercept="-1.1" /></feComponentTransfer>
        <feComposite in="SourceGraphic" in2="m" operator="in" result="s" />
        {/* bevel: light from the top left, a soft shade and a specular highlight */}
        <feGaussianBlur in="m" stdDeviation="3" result="h" />
        <feDiffuseLighting in="h" surfaceScale="3" diffuseConstant="1.06" lightingColor="#ffffff" result="df"><feDistantLight azimuth="225" elevation="62" /></feDiffuseLighting>
        <feComposite in="s" in2="df" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit" />
        <feSpecularLighting in="h" surfaceScale="3" specularConstant="0.8" specularExponent="28" lightingColor="#ffffff" result="sp"><feDistantLight azimuth="225" elevation="50" /></feSpecularLighting>
        <feComposite in="sp" in2="m" operator="in" result="spi" />
        <feComposite in="lit" in2="spi" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" />
      </filter>
    </>
  );
}

/** Lee as an SVG group, for use inside another SVG (the lockup). */
export function LeeArt({ mood = "idle", uid, flat = false }: { mood?: LeeMood; uid: string; flat?: boolean }) {
  const tail = `qk-t-${uid}`, body = `qk-b-${uid}`;
  const G = flat ? undefined : `url(#qk-gl-${uid})`;
  const p = PUPILS[mood];
  return (
    <g className="lee-figure">
      <defs>
        <linearGradient id={tail} gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="180" y2="160"><stop offset="0" stopColor={BRAND.spark} /><stop offset="1" stopColor={BRAND.lime} /></linearGradient>
        <linearGradient id={body} gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="180" y2="160"><stop offset="0" stopColor={BRAND.mint} /><stop offset="1" stopColor={BRAND.emerald} /></linearGradient>
        {!flat && <GlossDefs uid={uid} />}
      </defs>
      <g>
        <path className="lee-tail" d={TAIL} fill={`url(#${tail})`} filter={G} />
        <SeasonTail d={TAIL} uid={uid} filter={G} />
        <g className="lee-body">
          <g filter={G}>
            <path d={BODY} fill={`url(#${body})`} />
            <path className="lee-ear" d={EARS} fill={`url(#${body})`} />
          </g>
          <path d={BELLY} fill={BRAND.belly} filter={G} />
          {/* nose and the one buck tooth */}
          <rect x="50" y="90" width="10" height="10" fill={BRAND.ink} filter={G} />
          <rect x="50" y="100" width="10" height="10" fill="#FFFFFF" filter={G} />
          {EYES.map((x) => (
            <g key={x} className="lee-eye">
              {p === "happy" || p === "closed" ? (
                <>
                  <rect x={x} y="70" width="20" height="20" fill={`url(#${body})`} />
                  {p === "happy"
                    ? <path d={`M${x + 5} 75h10v5h-10zM${x} 80h5v5h-5zM${x + 15} 80h5v5h-5z`} fill={BRAND.ink} /> /* ^ ^ smiling eyes, on half cells */
                    : <rect x={x} y="82" width="20" height="5" fill={BRAND.ink} />}
                </>
              ) : (
                <>
                  <rect x={x} y="70" width="20" height="20" fill="#FFFFFF" filter={G} />
                  <g className="lee-pupil">
                    <rect x={x + p[0]} y={70 + p[1]} width="10" height="10" fill={BRAND.ink} filter={G} />
                    {!flat && <circle cx={x + p[0] + 4} cy={70 + p[1] + 4} r="1.6" fill="#FFFFFF" opacity="0.9" shapeRendering="geometricPrecision" />}
                  </g>
                </>
              )}
            </g>
          ))}
          <SeasonOutfit />
        </g>
      </g>
      <Extras mood={mood} />
    </g>
  );
}

/** Mood props: the extra pixels around Lee. Kept inside the 190×170 box (the top-left corner is empty). */
function Extras({ mood }: { mood: LeeMood }) {
  switch (mood) {
    case "thinking":
      return <g className="lee-think">{[10, 30, 50].map((x) => <rect key={x} x={x} y="10" width="10" height="10" fill={BRAND.mint} />)}</g>;
    case "snoozing":
      return (
        <g className="lee-zz" fill={BRAND.mint}>
          <path d="M40 0h25v5h-25zM55 5h5v5h-5zM50 10h5v5h-5zM45 15h5v5h-5zM40 20h25v5h-25z" />
          <path d="M72 14h16v4h-16zM80 18h4v4h-4zM76 22h4v4h-4zM72 26h16v4h-16z" opacity="0.7" />
        </g>
      );
    case "done":
      return <g className="lee-spark" fill={BRAND.spark}><path d="M5 15h5v5h-5zM0 20h15v5h-15zM5 25h5v5h-5z" /><path d="M85 0h5v5h-5zM80 5h15v5h-15zM85 10h5v5h-5z" /></g>;
    case "celebrate":
      return (
        <g className="lee-confetti">
          <rect x="0" y="10" width="8" height="8" fill={BRAND.spark} /><rect x="40" y="0" width="8" height="8" fill={BRAND.mint} />
          <rect x="85" y="15" width="8" height="8" fill={BRAND.belly} /><rect x="182" y="70" width="8" height="8" fill={BRAND.spark} />
          <rect x="10" y="165" width="8" height="5" fill={BRAND.mint} /><rect x="0" y="100" width="6" height="6" fill={BRAND.lime} />
        </g>
      );
    case "dash":
      return <g className="lee-speed" fill={BRAND.lime}><rect x="182" y="70" width="8" height="5" /><rect x="176" y="130" width="14" height="5" /><rect x="0" y="160" width="20" height="5" /></g>;
    case "oops":
      return <path className="lee-drop" d="M5 30h5v5h-5zM0 35h10v10h-10z" fill="#9ED8FF" />;
    default:
      return null;
  }
}

/**
 * Lee, the Quicklee squirrel. `mood` picks the pose; `still` drops every loop (use it for
 * repeated copies, e.g. older chat answers, so only one Lee on screen moves).
 * Decorative by default; pass `label` when Lee is the only thing that names a control.
 */
export function Lee({ mood = "idle", size = 40, still = false, flat, label, className = "" }: { mood?: LeeMood; size?: number | string; still?: boolean; flat?: boolean; label?: string; className?: string }) {
  const uid = safe(useId());
  return (
    <svg viewBox="0 0 190 170" width={size} height={typeof size === "number" ? (size * 170) / 190 : undefined} shapeRendering="crispEdges"
      className={`lee lee-${mood} ${still ? "lee-still" : ""} ${className}`} overflow="visible"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <LeeArt mood={mood} uid={uid} flat={flat ?? (typeof size !== "number" || size < 48)} />
    </svg>
  );
}

/** The custom pixel wordmark "quicklee" (viewBox 360×110, baseline at y 80, q descender to 100). */
const WORD = "M110 10h10v10h-10zM180 10h10v10h-10zM230 10h10v10h-10zM180 20h10v10h-10zM230 20h10v10h-10zM20 30h30v10h-30zM60 30h10v10h-10zM90 30h10v10h-10zM110 30h10v10h-10zM140 30h30v10h-30zM180 30h10v10h-10zM210 30h10v10h-10zM230 30h10v10h-10zM270 30h20v10h-20zM320 30h20v10h-20zM10 40h10v10h-10zM40 40h10v10h-10zM60 40h10v10h-10zM90 40h10v10h-10zM110 40h10v10h-10zM130 40h10v10h-10zM180 40h10v10h-10zM200 40h10v10h-10zM230 40h10v10h-10zM260 40h10v10h-10zM290 40h10v10h-10zM310 40h10v10h-10zM340 40h10v10h-10zM10 50h10v10h-10zM40 50h10v10h-10zM60 50h10v10h-10zM90 50h10v10h-10zM110 50h10v10h-10zM130 50h10v10h-10zM180 50h20v10h-20zM230 50h10v10h-10zM260 50h40v10h-40zM310 50h40v10h-40zM10 60h10v10h-10zM40 60h10v10h-10zM60 60h10v10h-10zM90 60h10v10h-10zM110 60h10v10h-10zM130 60h10v10h-10zM180 60h10v10h-10zM200 60h10v10h-10zM230 60h10v10h-10zM260 60h10v10h-10zM310 60h10v10h-10zM20 70h30v10h-30zM70 70h30v10h-30zM110 70h10v10h-10zM140 70h30v10h-30zM180 70h10v10h-10zM210 70h10v10h-10zM240 70h10v10h-10zM270 70h30v10h-30zM320 70h30v10h-30zM40 80h10v10h-10zM40 90h10v10h-10z";
const DOT = "M110 10h10v10h-10z"; // of the "i"

/**
 * Wordmark colours follow the theme: Forest on light, the Spark → Mint gradient on dark
 * (BRAND.md: never the gradient on a light background). `tone` forces one, e.g. on a
 * surface that is dark in both themes.
 */
function WordPath({ uid, x = 0, y = 0, scale = 1 }: { uid: string; x?: number; y?: number; scale?: number }) {
  const id = `qk-w-${uid}`;
  const lit = useLogoSeason() === "newyear"; // the firework over the "i" lights the letters around it
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" className="qk-w1" /><stop offset=".55" className="qk-w2" /><stop offset="1" className="qk-w3" />
        </linearGradient>
        {lit && (
          <radialGradient id={`${id}-lit`} gradientUnits="userSpaceOnUse" cx="115" cy="13" r="235">
            <stop offset="0" className="qk-n1" /><stop offset=".2" className="qk-n2" /><stop offset=".42" className="qk-n3" />
            <stop offset=".72" className="qk-w2" /><stop offset="1" className="qk-w3" />
          </radialGradient>
        )}
      </defs>
      <path d={lit ? WORD.replace(DOT, "") : WORD} fill={`url(#${id}${lit ? "-lit" : ""})`} />
      <SeasonDot />
    </g>
  );
}

type Tone = "auto" | "light" | "dark";
const toneCls = (t: Tone) => (t === "auto" ? "" : t === "dark" ? "qk-on-dark" : "qk-on-light");

export function Wordmark({ height = 22, tone = "auto", className = "" }: { height?: number; tone?: Tone; className?: string }) {
  const uid = safe(useId());
  return (
    <svg viewBox="5 5 350 100" height={height} width={(height * 350) / 100} shapeRendering="crispEdges" overflow="visible" className={`qk-word ${toneCls(tone)} ${className}`} role="img" aria-label="Quicklee">
      <WordPath uid={uid} />
    </svg>
  );
}

/**
 * Mascot + wordmark in one drawing. The letters' baseline sits on Lee's feet (one ground
 * line) and the q descender drops below it, as in the logo lockup. Lee stays alive in the
 * lockup: he blinks and sways unless `still`.
 */
export function Lockup({ height = 36, mood = "idle", still = false, flat, tone = "auto", className = "" }: { height?: number; mood?: LeeMood; still?: boolean; flat?: boolean; tone?: Tone; className?: string }) {
  const uid = safe(useId());
  // Wordmark at 1.4× so its x-height matches the lockup artwork; baseline 80×1.4 = 112 → feet at 160.
  return (
    <svg viewBox="5 5 700 190" height={height} width={(height * 700) / 190} shapeRendering="crispEdges" overflow="visible"
      className={`lee lee-${mood} ${still ? "lee-still" : ""} qk-word ${toneCls(tone)} ${className}`} role="img" aria-label="Quicklee">
      <LeeArt mood={mood} uid={uid} flat={flat ?? height < 48} />
      <TailBurst />
      <WordPath uid={uid} x={205} y={48} scale={1.4} />
    </svg>
  );
}
