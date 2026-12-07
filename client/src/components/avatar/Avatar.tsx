import { memo, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { backdrops, eyeColors, hairColors, paints, palettes, skins, tone, type AvatarConfig, type AvatarMood } from "@/data/avatars";
import { useEngineMood, useGaze, useKeyHop, avatarEngine } from "./engine";
import {
  Clay, ClayDefs, Eyewear, FacialHair, HEAD, HairBack, HairFront, HairShadow, Headwear, HeadwearBack, HijabDrape, HijabFrame,
  INK, OUTFITS, UidCtx, coversHair, ell, hidesEars, hidesHair, sparkle, useUid,
} from "./parts";

/*
 * A living profile avatar (spec: .claude/skills/avatars/SKILL.md).
 *
 *   <Avatar config={…} live />          follows the app-wide mood (MyAvatar does this)
 *   <Avatar config={…} mood="sleepy" />  a fixed expression
 *   <Avatar config={…} still />          a thumbnail: no loops, no gaze
 *
 * `depth` tilts the whole character toward the pointer (the big stage), `poke` lets a tap
 * tickle it (three quick pokes = sneeze) and `hover` says hello on pointer-over.
 */

type Props = {
  config: AvatarConfig;
  size?: number | string | undefined;
  mood?: AvatarMood | undefined;
  live?: boolean | undefined;
  still?: boolean | undefined;
  depth?: boolean | undefined;
  poke?: boolean | undefined;
  hover?: boolean | undefined;
  label?: string | undefined;
  className?: string | undefined;
};

const safe = (id: string) => "av" + id.replace(/[^a-zA-Z0-9_-]/g, "");
const hash = (s: string) => { let h = 3; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };

export function Avatar({ config, size = 40, mood: forced, live = false, still = false, depth = false, poke = false, hover = false, label, className = "" }: Props) {
  const uid = safe(useId());
  const engine = useEngineMood(live && !forced);
  const [local, setLocal] = useState<AvatarMood | null>(null);
  const [hovered, setHovered] = useState(false);
  const base: AvatarMood = forced ?? (live ? engine : "idle");
  const mood: AvatarMood = local ?? (hovered && (base === "idle" || base === "paying") ? "hello" : base);

  const wrap = useRef<HTMLSpanElement>(null);
  useGaze(wrap, !still);
  useKeyHop(wrap, live && !still);

  // Sneeze in two beats: "ah…" then "CHOO!".
  const [phase, setPhase] = useState<"ah" | "choo">("ah");
  useEffect(() => {
    if (mood !== "sneeze") return;
    setPhase("ah");
    const t = setTimeout(() => setPhase("choo"), still ? 0 : 720);
    return () => clearTimeout(t);
  }, [mood, still]);

  const taps = useRef<number[]>([]);
  const localTimer = useRef(0);
  useEffect(() => () => clearTimeout(localTimer.current), []);
  const flash = (m: AvatarMood, ms: number) => {
    clearTimeout(localTimer.current);
    setLocal(m);
    localTimer.current = window.setTimeout(() => setLocal(null), ms);
  };
  const onPoke = () => {
    if (!poke) return;
    avatarEngine.touch();
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < 900), t];
    if (taps.current.length >= 3) { taps.current = []; flash("sneeze", 1900); }
    else if (local !== "sneeze") flash("hello", 1100);
  };

  const px = typeof size === "number" ? size : undefined;
  const small = px !== undefined && px < 56;
  // Small avatars frame the face; bigger ones pull back to a bust so the outfit shows.
  const bust = !small;
  const blink = `${-((hash(uid) % 600) / 100).toFixed(2)}s`;
  return (
    <span ref={wrap} onPointerDown={poke ? onPoke : undefined}
      onPointerEnter={hover ? () => setHovered(true) : undefined} onPointerLeave={hover ? () => setHovered(false) : undefined}
      className={`av-wrap relative inline-block shrink-0 ${depth ? "av-depth" : ""} ${poke ? "cursor-pointer" : ""} ${className}`}
      style={{ width: size, height: size, "--blink": blink } as CSSProperties}>
      <AvatarSvg config={config} mood={mood} phase={phase} uid={uid} still={still} small={small} bust={bust} label={label} />
    </span>
  );
}

const AvatarSvg = memo(function AvatarSvg({ config: c, mood, phase, uid, still, small, bust, label }: {
  config: AvatarConfig; mood: AvatarMood; phase: "ah" | "choo"; uid: string; still: boolean; small: boolean; bust: boolean; label?: string | undefined;
}) {
  const skin = skins[c.skin];
  const hair = hairColors[c.hairColor].hex;
  const pal = palettes[c.palette].c;
  const hatColor = paints[c.headwearColor].hex;
  const [bgA, bgB] = backdrops[c.backdrop].c;
  const outfit = OUTFITS[c.outfit](pal, uid, skin.shade);
  const hat = coversHair(c.headwear);
  const noHair = hidesHair(c.headwear);
  const ears = !hidesEars(c.headwear);
  const browColor = c.hair === "bald" || c.hair === "buzz" ? tone(hair === "#EFE4C6" ? "#8A6A3A" : hair, -0.1) : tone(hair, -0.15);

  return (
    <UidCtx.Provider value={uid}>
      <svg viewBox="0 0 200 200" width="100%" height="100%" overflow="visible" data-mood={mood}
        className={`av ${still ? "av-still" : ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        <defs>
          <ClayDefs uid={uid} />
          <radialGradient id={`${uid}-bg`} cx=".3" cy=".22" r=".95">
            <stop offset="0" stopColor={bgA} />
            <stop offset="1" stopColor={bgB} />
          </radialGradient>
          <clipPath id={`${uid}-disc`}><circle cx="100" cy="100" r="100" /></clipPath>
          <clipPath id={`${uid}-head`}><path d={HEAD} /></clipPath>
          <clipPath id={`${uid}-eye`}><ellipse cx="0" cy="0" rx="8" ry="9.6" /></clipPath>
        </defs>

        <g clipPath={`url(#${uid}-disc)`}>
          <circle cx="100" cy="100" r="100" fill={`url(#${uid}-bg)`} />
          <g className="av-deco">
            <circle cx="36" cy="54" r="16" fill="#fff" opacity=".16" />
            <circle cx="166" cy="34" r="9" fill="#fff" opacity=".2" />
            <circle cx="172" cy="128" r="22" fill="#fff" opacity=".1" />
            <circle cx="22" cy="140" r="7" fill="#fff" opacity=".18" />
            <path d={sparkle(150, 70, 5)} fill="#fff" opacity=".35" />
          </g>
          {/* the character's soft shadow on the backdrop */}
          <g className="av-p-body"><ellipse cx="110" cy="104" rx="44" ry="50" fill="#1a0b2e" opacity=".16" filter={`url(#${uid}-soft)`} /></g>

          <g transform={bust ? "translate(100 26) scale(0.84) translate(-100 -26)" : undefined}>
          <g className="av-bob"><g className="av-hop">
            <g className="av-p-head"><g className="av-tilt">
              <HeadwearBack id={c.headwear} color={hatColor} />
              {!noHair && <HairBack id={c.hair} color={hair} hat={hat} />}
            </g></g>

            <g className="av-p-body"><g className="av-breathe">
              {outfit.behind}
              {outfit.under}
              <path d="M86 108 L86 150 C92 157 108 157 114 150 L114 108Z" fill={skin.shade} />
              <path d="M86 122 C94 133 106 133 114 122 L114 137 C106 143 94 143 86 137Z" fill={tone(skin.shade, -0.25)} opacity=".55" />
              {outfit.over}
            </g></g>

            <g className="av-p-head"><g className="av-tilt">
              {c.headwear === "hijab" && <HijabDrape color={hatColor} />}
              {ears && (
                <g className="av-p-ears">
                  {[59, 141].map((x) => (
                    <g key={x}>
                      <Clay d={ell(x, 92, 8, 11)} fill={skin.base} />
                      <path d={ell(x + (x < 100 ? 1.5 : -1.5), 93, 4, 6.5)} fill={skin.shade} opacity=".75" />
                      {c.extras.includes("hoops") && <circle cx={x} cy={107} r={5} fill="none" stroke="#F6C343" strokeWidth={2.2} />}
                      {c.extras.includes("studs") && <path d={sparkle(x, 104, 3.4)} fill="#FFF3A6" stroke="#E0A800" strokeWidth={0.7} />}
                    </g>
                  ))}
                </g>
              )}
              <Clay d={HEAD} fill={skin.base} />
              {/* warm glow on the lower face, like light through skin */}
              <ellipse cx="100" cy="112" rx="30" ry="16" fill={skin.lip} opacity=".08" />
              {!noHair && <HairShadow id={c.hair} hat={hat} />}
              {c.headwear === "hijab" && <HijabFrame color={hatColor} />}

              <g className="av-p-face">
                <Face c={c} mood={mood} phase={phase} skin={skin} brow={browColor} hair={hair} />
                <Eyewear id={c.eyewear} />
              </g>

              {!noHair && <g className="av-p-hair"><HairFront id={c.hair} color={hair} hat={hat} /></g>}
              <g className="av-p-hair"><Headwear id={c.headwear} color={hatColor} /></g>
            </g></g>
          </g></g>
          </g>
        </g>

        {/* glassy rim, like a lens */}
        <circle cx="100" cy="100" r="98.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
        <path d="M30 52 A86 86 0 0 1 82 16" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" />

        <g className="av-fx" transform={small ? "translate(200 0) scale(1.55) translate(-200 0)" : undefined}>
          <Fx mood={mood} phase={phase} uid={uid} small={small} />
        </g>
      </svg>
    </UidCtx.Provider>
  );
});

/* ================= Face ================= */

type Skin = (typeof skins)[keyof typeof skins];

/** [left, right] brow: lift (−up) and rotation (deg, + lowers the inner end). */
const BROWS: Record<AvatarMood | "ah" | "choo", [number, number, number, number]> = {
  idle: [0, -2, 0, 2], hello: [-4, -3, -4, 3], typing: [-5, -6, -5, 6], thinking: [-6, -12, 0, 8],
  paying: [-2, 10, -2, -10], celebrate: [-5, -4, -5, 4], sleepy: [3, -9, 3, 9], wake: [-7, -4, -7, 4],
  sneeze: [-6, -12, -6, 12], ah: [-6, -12, -6, 12], choo: [3, 14, 3, -14],
};

function Face({ c, mood, phase, skin, brow, hair }: { c: AvatarConfig; mood: AvatarMood; phase: "ah" | "choo"; skin: Skin; brow: string; hair: string }) {
  const key = mood === "sneeze" ? phase : mood;
  const [ly, lr, ry, rr] = BROWS[key];
  const blush = mood === "paying" || mood === "celebrate" || mood === "typing" || mood === "hello" || mood === "wake" ? 0.6 : mood === "sleepy" ? 0.45 : 0.32;
  const iris = eyeColors[c.eyes].iris;
  return (
    <>
      <ellipse cx="75" cy="108" rx="7.5" ry="4.6" fill="#FF6F91" opacity={blush} className="av-blush" />
      <ellipse cx="125" cy="108" rx="7.5" ry="4.6" fill="#FF6F91" opacity={blush} className="av-blush" />
      {c.extras.includes("freckles") && [[72, 103], [78, 101], [76, 107], [128, 103], [122, 101], [124, 107], [69, 107], [131, 107]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.1} fill={tone(skin.shade, -0.25)} opacity=".75" />)}
      {c.extras.includes("bindi") && <circle cx="100" cy="80" r="2.4" fill="#E11D48" />}
      <FacialHair id={c.facial} color={hair} />

      <Eye x={83} mood={mood} phase={phase} iris={iris} skin={skin} side={-1} />
      <Eye x={117} mood={mood} phase={phase} iris={iris} skin={skin} side={1} />

      <g transform={`translate(83 76) translate(0 ${ly}) rotate(${lr})`} className="av-brow"><path d="M-8.5 1.5 Q-1 -3.5 8 0" fill="none" stroke={brow} strokeWidth={4.2} strokeLinecap="round" /></g>
      <g transform={`translate(117 76) translate(0 ${ry}) rotate(${rr})`} className="av-brow"><path d="M8.5 1.5 Q1 -3.5 -8 0" fill="none" stroke={brow} strokeWidth={4.2} strokeLinecap="round" /></g>

      <g className={mood === "sneeze" && phase === "ah" ? "av-nose-twitch" : undefined}>
        <ellipse cx="100" cy="104.5" rx="4.8" ry="3.4" fill={skin.shade} opacity=".85" />
        <ellipse cx="98.6" cy="103.4" rx="1.6" ry="1" fill="#fff" opacity=".55" />
      </g>
      <Mouth mood={mood} phase={phase} skin={skin} />
      {mood === "sleepy" && <circle cx="108" cy="110" r="5" className="av-bubble" fill="#E8F6FF" fillOpacity=".55" stroke="#9CD3FF" strokeWidth="1" />}
    </>
  );
}

function Eye({ x, mood, phase, iris, skin, side }: { x: number; mood: AvatarMood; phase: "ah" | "choo"; iris: string; skin: Skin; side: -1 | 1 }) {
  const uid = useUid();
  const line = (d: string, w = 3.2) => <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  if (mood === "sleepy") return <g transform={`translate(${x} 93)`}>{line("M-7 -1 Q0 5.5 7 -1")}{line(`M${side * 6} 2 l${side * 2.4} 2.2`, 1.6)}</g>;
  if (mood === "celebrate") return <g transform={`translate(${x} 92)`}>{line("M-7 3 Q0 -7 7 3", 3.4)}</g>;
  if (mood === "sneeze" && phase === "choo") return <g transform={`translate(${x} 92)`}>{line(side < 0 ? "M-6 -5 L5 0 L-6 5" : "M6 -5 L-5 0 L6 5", 3.2)}</g>;
  const money = mood === "paying";
  const wide = mood === "wake";
  const half = mood === "sneeze" && phase === "ah";
  const r = wide ? 4.5 : mood === "typing" ? 6.2 : 5.6;
  return (
    <g transform={`translate(${x} 92) ${wide ? "scale(1.12)" : ""}`}>
      <ellipse cx="0" cy="0" rx="8" ry="9.6" fill="#fff" />
      <ellipse cx="0" cy="-3" rx="7" ry="5" fill="#1a0b2e" opacity=".07" />
      <g clipPath={`url(#${uid}-eye)`}>
        <g className="av-look">
          {money ? (
            <g className="av-coin-eye">
              <circle cx="0" cy="0.5" r="6.2" fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth="1" />
              <text x="0" y="3.6" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ) : (
            <>
              <circle cx="0" cy="0.5" r={r} fill={iris} />
              <circle cx="0" cy="0.5" r={r * 0.55} fill={INK} />
              <circle cx={-r * 0.38} cy={-r * 0.38} r={r * 0.36} fill="#fff" />
              <circle cx={r * 0.42} cy={r * 0.48} r={r * 0.16} fill="#fff" opacity=".9" />
              {mood === "typing" && <path d={sparkle(r * 0.35, -r * 0.1, 2.6)} fill="#fff" className="av-twinkle" />}
            </>
          )}
        </g>
        {/* the lid: blinks, and sits half-closed for the "ah" before a sneeze */}
        <rect x="-9" y="-10" width="18" height="20" fill={skin.base} className={half ? "av-lid-half" : "av-lid"} />
      </g>
      <path d="M-8.4 -2 Q0 -13.2 8.4 -2" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".9" />
      <path d={side < 0 ? "M-8 -3 l-2.8 -2.2" : "M8 -3 l2.8 -2.2"} stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
    </g>
  );
}

function Mouth({ mood, phase, skin }: { mood: AvatarMood; phase: "ah" | "choo"; skin: Skin }) {
  const uid = useUid();
  const inside = "#5B1E2D", tongue = "#FF7A8A";
  const open = (d: string, teeth?: boolean, tong = true) => (
    <g>
      <path d={d} fill={inside} stroke={tone(skin.lip, -0.2)} strokeWidth="1.2" strokeLinejoin="round" />
      <clipPath id={`${uid}-mouth`}><path d={d} /></clipPath>
      <g clipPath={`url(#${uid}-mouth)`}>
        {teeth && <rect x="-14" y="-6" width="28" height="4.6" rx="2" fill="#fff" />}
        {tong && <ellipse cx="0" cy="10" rx="7" ry="5" fill={tongue} />}
      </g>
    </g>
  );
  let body;
  switch (mood === "sneeze" ? phase : mood) {
    case "hello": body = open("M-10 -2 Q0 13 10 -2 Q0 1 -10 -2Z"); break;
    case "typing": body = open("M-11 -3 Q0 16 11 -3 Q0 0 -11 -3Z", true); break;
    case "celebrate": body = open("M-12 -3 Q0 18 12 -3 Q0 0 -12 -3Z", true); break;
    case "paying": body = (
      <g>
        <path d="M-12 -2 Q0 12 12 -2 Q0 1 -12 -2Z" fill="#fff" stroke={tone(skin.lip, -0.25)} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M-10 1.5 Q0 4 10 1.5 M-4 -0.5 L-4 6 M4 -0.5 L4 6" fill="none" stroke={tone(skin.lip, -0.25)} strokeWidth="0.9" opacity=".6" />
      </g>
    ); break;
    case "thinking": body = <path d="M-3 2 Q3 3 9 -2" fill="none" stroke={tone(skin.lip, -0.15)} strokeWidth="3" strokeLinecap="round" />; break;
    case "sleepy": body = <ellipse cx="0" cy="1" rx="3.2" ry="2.6" fill={inside} />; break;
    case "wake": body = <ellipse cx="0" cy="1" rx="4.6" ry="5.6" fill={inside} />; break;
    case "ah": body = <g className="av-ah"><ellipse cx="0" cy="2" rx="5.2" ry="7" fill={inside} /><ellipse cx="0" cy="6" rx="3.4" ry="2.4" fill={tongue} /></g>; break;
    case "choo": body = <path d="M-7 1 Q0 -3 7 1" fill="none" stroke={tone(skin.lip, -0.15)} strokeWidth="3.2" strokeLinecap="round" />; break;
    default: body = <path d="M-9 -1 Q0 8 9 -1" fill="none" stroke={tone(skin.lip, -0.1)} strokeWidth="3" strokeLinecap="round" />;
  }
  return <g transform="translate(100 117)">{body}</g>;
}

/* ================= FX ================= */

function Fx({ mood, phase, uid, small }: { mood: AvatarMood; phase: "ah" | "choo"; uid: string; small: boolean }) {
  const txt = { fontFamily: "ui-rounded, system-ui, sans-serif", fontWeight: 900, paintOrder: "stroke" as const, stroke: "#fff", strokeLinejoin: "round" as const };
  switch (mood) {
    case "sleepy":
      return (
        <g>
          {[[150, 62, 26], [166, 42, 33], [182, 18, 40]].map(([x, y, s], i) => (
            <text key={i} x={x} y={y} fontSize={s} fill="#6D5BFF" strokeWidth={5} className="av-z" style={{ ...txt, animationDelay: `${i * 0.7}s` }}>{i === 2 ? "Z" : "z"}</text>
          ))}
        </g>
      );
    case "thinking":
      return (
        <g>
          {[[150, 54, 4.5], [163, 38, 6.5], [180, 18, 10]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" stroke="#B9A6FF" strokeWidth={1.5} className="av-dot" style={{ animationDelay: `${i * 0.25}s` }} />
          ))}
        </g>
      );
    case "typing":
      return (
        <g>
          {(small ? [[176, 24, 11, "#FFD23F"], [192, 50, 7, "#FF6FB1"]] : [[34, 40, 9, "#FFD23F"], [168, 46, 11, "#FF6FB1"], [176, 96, 7, "#21C7B7"]]).map(([x, y, r, f], i) => (
            <path key={i} d={sparkle(x as number, y as number, r as number)} fill={f as string} stroke="#fff" strokeWidth={1.6} className="av-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      );
    case "paying":
      return (
        <g>
          {(small ? [[180, 34, 15, 0]] : [[164, 150, 13, 0], [36, 160, 10, 0.9], [176, 96, 8, 1.6]]).map(([x, y, r, d], i) => (
            <g key={i} className="av-coin" style={{ animationDelay: `${d}s` }}>
              <circle cx={x} cy={y} r={r} fill={`url(#${uid}-coin)`} stroke="#C98A00" strokeWidth={1.4} />
              <text x={x} y={(y as number) + (r as number) * 0.42} textAnchor="middle" fontSize={(r as number) * 1.25} fontWeight={900} fill="#8A5A00" fontFamily="system-ui, sans-serif">₹</text>
            </g>
          ))}
        </g>
      );
    case "celebrate":
      return (
        <g>
          {(small ? [["#FF6FB1", 150, 14, -20], ["#FFD23F", 176, 30, 15], ["#21C7B7", 190, 8, -30], ["#7B4DFF", 186, 52, 25]] : [["#FF6FB1", 30, 40, -20], ["#FFD23F", 60, 18, 15], ["#21C7B7", 140, 16, -30], ["#7B4DFF", 172, 40, 25], ["#FF8A1F", 18, 90, 40], ["#2FD58E", 184, 88, -15], ["#3DA5FF", 100, 8, 10]]).map(([f, x, y, r], i) => (
            <rect key={i} x={x as number} y={y as number} width={9} height={5} rx={1.5} fill={f as string} transform={`rotate(${r} ${x} ${y})`} className="av-confetti" style={{ animationDelay: `${i * 0.08}s` }} />
          ))}
        </g>
      );
    case "wake":
      return <text x={160} y={52} fontSize={46} fill="#FF4D8D" strokeWidth={6} className="av-pop" style={txt}>!</text>;
    case "sneeze":
      return phase === "choo" ? (
        <g className="av-pop">
          <text x={146} y={44} fontSize={24} fill="#FF6B5B" strokeWidth={5} transform="rotate(-12 146 44)" textAnchor="middle" style={txt}>ACHOO!</text>
          {[[130, 122, 2.6], [140, 114, 2], [138, 130, 1.8], [148, 124, 1.4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#BFE3FF" stroke="#7CC0F5" strokeWidth={0.6} />)}
        </g>
      ) : <text x={150} y={48} fontSize={22} fill="#7B4DFF" strokeWidth={5} className="av-ahh" style={txt}>ah…</text>;
    default:
      return null;
  }
}
