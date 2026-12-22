import { useId } from "react";
import styles from "./StateArt.module.css";

const pigments = {
  clay: ["#ffe0b4", "#e7a17d", "#af7270"],
  sea: ["#d3e5da", "#85b5b5", "#597d92"],
  ink: ["#a0b3c7", "#70849e", "#515b7a"],
  paper: ["#fff9e9", "#f7e8d0", "#ddbcaa"],
  gold: ["#fff0bb", "#efc27d", "#c88d66"],
};
type Paint = Record<keyof typeof pigments, string>;

function Spark({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        className={styles["spark"]}
        fill="#eab376"
        d="M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11"
      />
    </g>
  );
}

function Projects({ clay, ink, sea, paper, gold }: Paint) {
  return (
    <>
      <path
        fill={clay}
        d="M52 76L67 53Q69 50 74 50L108 49L120 58H168Q174 58 177 65L184 78Z"
      />
      <path fill={ink} d="M53 76L71 61L172 62L185 77L163 119H78Z" />
      <g className={styles["lift"]}>
        <g transform="rotate(-8 120 61)">
          <rect x="82" y="19" width="79" height="63" rx="7" fill={paper} />
          <rect x="89" y="26" width="65" height="48" rx="4" fill="#cededc" />
          <circle cx="137" cy="39" r="8" fill={gold} />
          <path fill={sea} d="M89 61Q102 52 111 41Q117 35 125 49L149 74H89Z" />
          <path fill={ink} d="M89 68Q109 68 129 55T154 53V74H89Z" />
        </g>
      </g>
      <path
        fill={clay}
        d="M53 76L185 76L178 132Q178 138 171 138L67 137Q61 137 61 131Z"
      />
      <path fill="#905d60" opacity=".38" d="M54 77L185 76L182 106L59 111Z" />
      <path fill={gold} d="M53 76L185 76L201 97Q205 102 198 102L72 101Z" />
      <path fill={paper} opacity=".65" d="M120 76H141L155 102L135 101Z" />
      <path fill={clay} d="M53 76L72 101L40 99Q36 99 39 94Z" />
      <path
        fill="none"
        stroke="#fff1d3"
        strokeWidth="2"
        d="M55 76Q122 75 184 76"
      />
      <path
        stroke="#965c58"
        strokeWidth="2"
        opacity=".65"
        d="M75 127h17m-13 -2v-10m-4 4 4 -4 4 4m5 6v-10m-4 4 4 -4 4 4"
      />
      <Spark x={57} y={36} />
      <Spark x={186} y={28} scale={0.65} />
    </>
  );
}

function Documents({ clay, sea, paper, ink }: Paint) {
  return (
    <>
      <path fill={ink} d="M50 72L111 26Q120 19 129 26L190 72V130H50Z" />
      <g clipPath="inset(0 0 28px 0)">
        <g className={styles["letter"]}>
          <g transform="rotate(7 120 70)">
            <rect x="72" y="19" width="96" height="99" rx="6" fill={paper} />
            <path
              stroke="#aa9a94"
              strokeLinecap="round"
              strokeWidth="3"
              opacity=".6"
              d="M87 39h22M87 54h63M87 63h50"
            />
            <path
              stroke="#a77a71"
              strokeWidth="1.8"
              fill="none"
              d="M107 86q17 -28 13 -13t9 3q-2 8 11 2"
            />
            <path fill={clay} d="M136 28h22v18h-22z" />
            <circle cx="147" cy="37" r="5" fill={paper} />
          </g>
        </g>
      </g>
      <path
        fill={sea}
        d="M50 72L120 108L190 72L189 132Q189 138 181 138H58Q50 138 50 131Z"
      />
      <path
        fill={ink}
        opacity=".5"
        d="M51 133L110 101Q120 95 130 101L188 133Z"
      />
      <path
        fill={sea}
        d="M51 135L109 104Q120 98 131 104L188 135Q187 139 180 139H59Q52 139 51 135"
      />
      <circle cx="120" cy="107" r="13" fill={clay} />
      <circle
        cx="120"
        cy="107"
        r="9"
        fill="none"
        stroke="#ffdcac"
        strokeWidth="1.5"
      />
      <Spark x={46} y={41} scale={0.8} />
      <Spark x={185} y={52} scale={0.5} />
    </>
  );
}

function Search({ gold, sea, ink, paper }: Paint) {
  return (
    <>
      <path
        stroke={ink}
        strokeWidth="7"
        strokeLinecap="round"
        d="M84 138L120 77L156 138M120 83V133"
        fill="none"
      />
      <g className={styles["scope"]}>
        <g transform="rotate(-22 120 77)">
          <rect x="42" y="68" width="68" height="18" rx="5" fill={ink} />
          <rect x="38" y="65" width="10" height="24" rx="4" fill={gold} />
          <rect x="65" y="63" width="74" height="28" rx="4" fill={gold} />
          <path fill={sea} d="M93 60L184 51V103L93 94Z" />
          <rect x="88" y="58" width="10" height="38" rx="3" fill={ink} />
          <path
            d="M103 65L168 59"
            stroke={paper}
            strokeWidth="3"
            opacity=".6"
          />
          <ellipse
            cx="183"
            cy="77"
            rx="13"
            ry="28"
            fill={ink}
            stroke={gold}
            strokeWidth="6"
          />
          <path
            d="M179 69Q180 58 184 59"
            fill="none"
            stroke={paper}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </g>
      <circle cx="120" cy="83" r="12" fill={ink} />
      <circle cx="120" cy="83" r="6" fill={gold} />
      <Spark x={65} y={47} />
      <Spark x={206} y={22} scale={0.65} />
      <path fill={gold} d="M102 15a17 17 0 1 0 18 24Q97 46 102 15" />
    </>
  );
}

function Meetings({ clay, ink, sea, paper, gold }: Paint) {
  return (
    <>
      <path
        stroke={ink}
        strokeWidth="8"
        strokeLinecap="round"
        d="M96 117L85 137M144 117L155 137M120 39V25M115 25H125"
      />
      <g className={styles["bells"]}>
        <path
          fill={clay}
          d="M52 54C38 28 78 4 95 25Q98 29 93 32L58 55Q54 58 52 54M188 54C202 28 162 4 145 25Q142 29 147 32L182 55Q186 58 188 54"
        />
        <path stroke={ink} strokeWidth="6" d="M75 44L88 58M165 44L152 58" />
      </g>
      <circle cx="120" cy="82" r="53" fill={sea} />
      <circle
        cx="120"
        cy="82"
        r="44"
        fill={paper}
        stroke={ink}
        strokeWidth="3"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${30 * i} 120 82)`}
          d="M120 44v4"
          stroke="#b79d91"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
      <path
        stroke={ink}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        d="M101 70L120 82L143 63"
      />
      <path
        className={styles["hand"]}
        stroke="#d98971"
        strokeWidth="2"
        d="M120 91V49"
      />
      <circle cx="120" cy="82" r="5" fill={gold} />
      <Spark x={45} y={83} scale={0.65} />
      <Spark x={193} y={69} />
    </>
  );
}

function Failure({ clay, sea, ink, gold }: Paint) {
  return (
    <>
      <g className={styles["left"]}>
        <path
          fill="none"
          stroke={ink}
          strokeWidth="9"
          d="M18 127C58 132 21 71 65 78"
        />
        <path
          stroke="#9b9faa"
          strokeWidth="6"
          strokeLinecap="round"
          d="M89 69H111M89 86H111"
        />
        <path fill={clay} d="M54 68H63Q67 55 90 55V100Q67 100 63 87H54Z" />
        <rect x="84" y="52" width="12" height="50" rx="5" fill={gold} />
        <path stroke="#ffe3c0" strokeWidth="3" d="M69 68Q72 63 80 63" />
      </g>
      <g className={styles["right"]}>
        <path
          fill="none"
          stroke={ink}
          strokeWidth="9"
          d="M222 127C182 132 219 71 175 78"
        />
        <path
          fill={sea}
          d="M186 68H177Q173 55 150 55V100Q173 100 177 87H186Z"
        />
        <rect x="141" y="52" width="16" height="50" rx="6" fill={ink} />
        <path stroke="#cee7dd" strokeWidth="3" d="M171 68Q168 63 161 63" />
      </g>
      <g
        className={styles["spark"]}
        stroke="#dca679"
        strokeWidth="4"
        strokeLinecap="round"
      >
        <path d="M118 42L109 30M130 41L137 25M125 112L121 126" />
      </g>
    </>
  );
}

function PlanCard({
  clay,
  sea,
  ink,
  gold,
  paper,
  failed,
}: Paint & { failed: boolean }) {
  return (
    <>
      <g className={failed ? styles["wobble"] : styles["unfold"]}>
        <g transform={failed ? "rotate(9 120 85)" : "rotate(-9 120 85)"}>
          <rect x="45" y="37" width="150" height="95" rx="17" fill={ink} />
          <rect
            x="45"
            y="32"
            width="150"
            height="95"
            rx="17"
            fill={failed ? clay : sea}
          />
          <path
            d="M45 64 Q98 62 144 36 L112 123 L60 127 Q45 125 45 110Z"
            fill={paper}
            opacity=".16"
          />
          <path
            d="M50 41 Q54 33 68 33 H174"
            stroke={paper}
            opacity=".78"
            strokeWidth="2"
            fill="none"
          />
          <rect x="64" y="54" width="30" height="22" rx="5" fill={gold} />
          <path
            d="M74 54V76 M84 54V76 M64 65H74 M84 65H94"
            stroke="#b98561"
            opacity=".7"
          />
          <path
            d="M66 98H116 M66 108H94"
            stroke={paper}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className={styles["seal"]}>
        <circle cx="170" cy="102" r="34" fill={ink} />
        <circle cx="170" cy="98" r="34" fill={paper} />
        <circle cx="170" cy="98" r="28" fill={failed ? clay : sea} />
        <path
          className={styles["mark"]}
          d={
            failed
              ? "M159 87L181 109 M181 87L159 109"
              : "M155 98 L166 109 L186 86"
          }
          pathLength="1"
          stroke="#fff9ed"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="7"
          fill="none"
        />
      </g>
      {failed ? (
        <path
          d="M41 26L34 14 M28 38L14 35 M53 21L55 10"
          stroke={clay}
          strokeLinecap="round"
          strokeWidth="4"
        />
      ) : (
        <>
          <Spark x={47} y={32} />
          <Spark x={211} y={51} scale={0.8} />
          <Spark x={100} y={17} scale={0.7} />
          <g
            className={styles["ribbons"]}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
          >
            <path d="M22 100Q15 90 26 86T24 74" stroke={sea} />
            <path d="M126 17Q133 25 141 13 M204 17L209 24" stroke={clay} />
            <path d="M75 24L70 16 M217 78L225 73" stroke={gold} />
          </g>
        </>
      )}
    </>
  );
}

const scenes = {
  activated: (paint: Paint) => <PlanCard {...paint} failed={false} />,
  declined: (paint: Paint) => <PlanCard {...paint} failed />,
  projects: Projects,
  documents: Documents,
  search: Search,
  meetings: Meetings,
  failure: Failure,
};
export type StateScene = keyof typeof scenes;

export function StateArt({
  scene,
  large = false,
}: {
  scene: StateScene;
  large?: boolean;
}) {
  const id = useId();
  const Scene = scenes[scene];
  const paint = (name: keyof Paint) => `url(#${id}-${name})`;
  return (
    <svg
      key={scene}
      className={styles["art"]}
      aria-hidden="true"
      focusable="false"
      width={large ? 240 : 168}
      viewBox="0 0 240 160"
    >
      <defs>
        {Object.entries(pigments).map(([name, [light, mid, deep]]) => (
          <linearGradient key={name} id={`${id}-${name}`} x2="26%" y2="100%">
            <stop stopColor={light} />
            <stop offset=".52" stopColor={mid} />
            <stop offset="1" stopColor={deep} />
          </linearGradient>
        ))}
        <radialGradient id={id + "-ground"}>
          <stop stopColor="#726077" stopOpacity=".29" />
          <stop offset="1" stopColor="#726077" stopOpacity="0" />
        </radialGradient>
        <filter id={id + "-grain"} colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".65"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComposite in2="SourceGraphic" operator="in" />
          <feBlend in2="SourceGraphic" mode="soft-light" />
        </filter>
      </defs>
      <ellipse cx="120" cy="138" rx="103" ry="12" fill={`url(#${id}-ground)`} />
      <g filter={`url(#${id}-grain)`}>
        <Scene
          clay={paint("clay")}
          sea={paint("sea")}
          ink={paint("ink")}
          paper={paint("paper")}
          gold={paint("gold")}
        />
      </g>
    </svg>
  );
}
