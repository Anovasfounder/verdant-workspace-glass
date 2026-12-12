// Inside the cottage: the lamp-lit room, the MacBook close-up with the note, and the "ouch" close-up.
import { Bicycle, ProfileHead, rng } from "./garden";

/* ---------- The guy at his desk, facing right (room coordinates) ---------- */

function SeatedGuy() {
  return (
    <g>
      {/* chair */}
      <path d="M606 470 L 600 700" stroke="#5b3a22" strokeWidth="12" strokeLinecap="round" />
      <path d="M590 640 L 722 640 L 716 658 L 596 658Z" fill="#7a4d2c" />
      <path d="M600 658 L 596 840 M708 658 L 714 840" stroke="#5b3a22" strokeWidth="10" strokeLinecap="round" />
      {/* far leg */}
      <path d="M650 628 L 768 636" stroke="#b19c78" strokeWidth="34" strokeLinecap="round" />
      <path d="M768 636 L 776 790" stroke="#b19c78" strokeWidth="28" strokeLinecap="round" />
      <path d="M762 790 Q 776 780 794 786 L 812 796 Q 816 806 808 808 L 762 808Z" fill="#d7d3ca" />
      {/* far arm */}
      <path d="M716 500 Q 772 548 846 588" stroke="#7d6fc6" strokeWidth="24" strokeLinecap="round" fill="none" />
      {/* hoodie */}
      <path d="M612 640 Q 598 560 630 500 Q 660 456 714 454 Q 756 458 768 496 Q 780 548 762 600 L 744 646Z" fill="url(#lp-hoodie)" />
      <path d="M650 470 Q 664 448 690 452 Q 676 474 660 484Z" fill="#7d6fc6" />
      <path d="M612 640 Q 598 560 630 500" fill="none" stroke="#ffcf7a" strokeWidth="4" opacity="0.5" />
      {/* near leg */}
      <path d="M660 640 L 786 652" stroke="#d7c4a3" strokeWidth="36" strokeLinecap="round" />
      <path d="M786 652 L 792 806" stroke="#d7c4a3" strokeWidth="30" strokeLinecap="round" />
      <path d="M776 806 Q 792 796 812 802 L 832 812 Q 836 824 826 826 L 776 826Z" fill="#f6f3ec" />
      {/* near arm, hands on the keyboard */}
      <g className="lp-typing">
        <path d="M730 504 Q 790 556 858 596" stroke="url(#lp-hoodie)" strokeWidth="28" strokeLinecap="round" fill="none" />
        <circle cx="866" cy="598" r="11" fill="#a8714f" />
      </g>
      <path d="M724 456 L 730 432" stroke="#8b5a3d" strokeWidth="18" strokeLinecap="round" />
      <g transform="translate(746 400) scale(1.15)"><ProfileHead /></g>
    </g>
  );
}

const stars = (() => { const r = rng(5); return Array.from({ length: 22 }, () => ({ x: 100 + r() * 220, y: 196 + r() * 180, s: 0.8 + r() * 1.6 })); })();

/** Wide shot: window with the night garden, lamp light on the wall with his big shadow in it. */
export function Room() {
  return (
    <svg viewBox="0 0 1600 900" width="1600" height="900" aria-hidden className="block">
      <defs>
        <linearGradient id="lp-room-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24251a" /><stop offset="1" stopColor="#4a4127" /></linearGradient>
        <linearGradient id="lp-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141f3d" /><stop offset="1" stopColor="#3a4f7c" /></linearGradient>
        <linearGradient id="lp-screen-beam" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#cdeeff" stopOpacity="0.7" /><stop offset="1" stopColor="#cdeeff" stopOpacity="0" /></linearGradient>
        <linearGradient id="lp-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a2e1b" /><stop offset="1" stopColor="#2a190e" /></linearGradient>
      </defs>
      <g filter="url(#lp-paint-soft)">
        <rect width="1600" height="800" fill="url(#lp-room-wall)" />
        {/* lamp light thrown on the wall, painted like a sun patch */}
        <polygon points="340,90 1040,50 1110,590 400,630" fill="#ffc65a" opacity="0.5" filter="url(#lp-blur-m)" />
        <polygon points="420,140 980,110 1030,540 470,570" fill="#ffd77e" opacity="0.35" />
        {/* his shadow inside the patch */}
        <g className="lp-sil" color="#2a1b0c" opacity="0.32" transform="translate(-560 -340) scale(1.55)" filter="url(#lp-blur-s)"><SeatedGuy /></g>
        {/* window */}
        <rect x="80" y="170" width="260" height="360" rx="8" fill="#5a3a22" />
        <rect x="96" y="186" width="228" height="328" fill="url(#lp-night)" />
        {stars.map((s, i) => <circle key={i} className="lp-twinkle" cx={s.x} cy={s.y} r={s.s} fill="#fff6dc" style={{ animationDelay: `${(i % 7) * 0.5}s` }} />)}
        <circle cx="270" cy="250" r="26" fill="#f6efd6" />
        <circle cx="270" cy="250" r="70" fill="#f6efd6" opacity="0.12" />
        <path d="M96 470 C 150 430 220 440 324 420 L 324 514 L 96 514Z" fill="#16261d" />
        <path d="M210 186 V514 M96 350 H324" stroke="#5a3a22" strokeWidth="8" />
        <path d="M60 150 Q 90 340 70 560 L 120 560 Q 140 340 110 150Z" fill="#9e4a36" />
        <path d="M300 150 Q 330 340 320 560 L 370 560 Q 380 340 350 150Z" fill="#b5573f" />
        <rect x="66" y="526" width="290" height="14" rx="4" fill="#6b4529" />
        {/* polaroids on a string */}
        <path d="M700 150 Q 900 196 1100 150" fill="none" stroke="#c9b48a" strokeWidth="2" />
        {[[740, 162, -6, "#f3a3b8"], [820, 176, 4, "#9fd3c7"], [900, 182, -3, "#ffd27a"], [980, 176, 6, "#b6a6f0"], [1060, 160, -5, "#f7b27a"]].map(([x, y, r, c], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <rect x="-24" y="0" width="48" height="56" fill="#f8f3e6" />
            <rect x="-19" y="5" width="38" height="36" fill={c as string} />
          </g>
        ))}
        {/* floor */}
        <rect y="800" width="1600" height="100" fill="url(#lp-floor)" />
        <rect y="794" width="1600" height="10" fill="#2e1d10" />
        {[860, 900].map((y) => <path key={y} d={`M0 ${y} H1600`} stroke="#22140a" strokeWidth="2" />)}
        <polygon points="100,540 330,540 720,900 0,900" fill="#9fc0ff" opacity="0.07" />
        {/* the roadster, parked inside */}
        <g transform="translate(1330 520) scale(0.74)"><Bicycle /></g>
        {/* desk */}
        <rect x="560" y="610" width="760" height="22" rx="4" fill="#a86d40" />
        <rect x="560" y="608" width="760" height="5" fill="#dca06a" />
        <rect x="580" y="632" width="720" height="70" fill="#7a4a2b" />
        <rect x="1110" y="650" width="120" height="34" rx="4" fill="#6a3f24" />
        <circle cx="1170" cy="667" r="4" fill="#d9b06a" />
        <path d="M600 700 L 600 836 M1280 700 L 1280 836" stroke="#5e3a22" strokeWidth="16" strokeLinecap="round" />
        {/* books */}
        <rect x="566" y="574" width="80" height="14" rx="2" fill="#3f6f73" />
        <rect x="572" y="588" width="74" height="12" rx="2" fill="#c9604a" />
        <rect x="564" y="600" width="84" height="10" rx="2" fill="#e2c37a" />
      </g>
      <SeatedGuy />
      {/* MacBook, side on, screen facing him */}
      <path d="M840 598 L 1010 598 L 1004 611 L 846 611Z" fill="#c9ccd2" />
      <path d="M1004 606 L 1052 462 L 1062 465 L 1014 608Z" fill="#b5b8bf" />
      <path d="M1006 604 L 1052 464" stroke="#d8f1ff" strokeWidth="3" />
      <polygon className="lp-screen-beam" points="1050,468 1006,602 730,520 742,380" fill="url(#lp-screen-beam)" opacity="0.4" />
      {/* the ping: a note just arrived */}
      <g className="lp-ping" transform="translate(1046 430)">
        <circle r="26" fill="none" stroke="#ffe07a" strokeWidth="3" className="lp-ping-ring" />
        <rect x="-15" y="-15" width="30" height="30" rx="5" fill="#ffe07a" transform="rotate(-6)" />
        <path d="M0 -8 V3 M0 9 V9.5" stroke="#5a4110" strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* mug with steam */}
      <path d="M1096 572 H1126 L 1122 608 H1100Z" fill="#e2604a" />
      <path d="M1126 580 Q 1140 584 1136 596 Q 1132 602 1122 600" fill="none" stroke="#e2604a" strokeWidth="5" />
      {[0, 1, 2].map((i) => <path key={i} className="lp-steam" d={`M${1104 + i * 8} 566 q -8 -14 0 -26 q 8 -12 0 -26`} fill="none" stroke="#fff3e0" strokeWidth="3" strokeLinecap="round" style={{ animationDelay: `${i * 0.8}s` }} />)}
      {/* desk lamp */}
      <ellipse cx="1240" cy="608" rx="34" ry="7" fill="#2f2f33" />
      <path d="M1240 604 L 1262 520 L 1196 470" fill="none" stroke="#3a3a40" strokeWidth="7" strokeLinecap="round" />
      <path d="M1160 452 L 1218 470 L 1196 506 L 1150 484Z" fill="#2f6f63" />
      <ellipse cx="1172" cy="494" rx="22" ry="9" fill="#fff4c7" transform="rotate(28 1172 494)" />
      <circle cx="1166" cy="500" r="190" fill="url(#lp-warm)" opacity="0.8" />
      <ellipse cx="1120" cy="612" rx="220" ry="16" fill="#ffd27a" opacity="0.35" />
      {/* string lights near the ceiling */}
      <path d="M0 50 Q 400 110 800 70 Q 1200 110 1600 50" fill="none" stroke="#2a2016" strokeWidth="2" />
      {Array.from({ length: 17 }, (_, i) => {
        const x = i * 100, y = 50 + Math.sin((x / 800) * Math.PI) * 40 + 6;
        return <g key={i}><circle cx={x} cy={y} r="16" fill="url(#lp-warm)" /><circle className="lp-bulb" cx={x} cy={y} r="4.5" fill="#ffe9a8" style={{ animationDelay: `${(i % 4) * 0.5}s` }} /></g>;
      })}
    </svg>
  );
}

/* ---------- Close-up: the MacBook screen and the note (world 1600 × 2400) ---------- */

export const REVISIONS: { text: string; strike?: boolean }[] = [
  { text: "make the logo bigger" }, { text: "ok now a bit smaller" }, { text: "can it be more blue?" }, { text: "less blue. more… vibes" },
  { text: "make it pop ✨" }, { text: "move the button 2px left" }, { text: "actually, right" }, { text: "new font pls" },
  { text: "the old font was better" }, { text: "add more white space" }, { text: "too much white space" }, { text: "can we see v1 again?" },
  { text: "my nephew had an idea" }, { text: "Comic Sans? just to try" }, { text: "make the green less green" }, { text: "logo, but sideways" },
  { text: "add a dancing cat", strike: true }, { text: "bring back the cat" }, { text: "more premium" }, { text: "but also playful" },
  { text: "and minimal" }, { text: "and loud" }, { text: "change the photo" }, { text: "change it back" },
  { text: "why is everything popping" }, { text: "one tiny change (it's big)" }, { text: "redo the whole thing?" }, { text: "same budget ofc" },
  { text: "need it by tonight 🙏" }, { text: "final changes ✅" }, { text: "final final changes" }, { text: "final_final_v7" },
  { text: "last one i promise" }, { text: "ok really the last one" }, { text: "…" },
];
export const NOTE = { x: 640, y: 120, w: 330, len: 2120 };

export function Laptop() {
  return (
    <svg viewBox="0 0 1600 2400" width="1600" height="2400" aria-hidden className="block">
      <defs>
        <linearGradient id="lp-wall-dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262116" /><stop offset="1" stopColor="#3b311f" /></linearGradient>
        <linearGradient id="lp-wallpaper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1f3d5c" /><stop offset="0.55" stopColor="#6a4c8c" /><stop offset="1" stopColor="#e89c76" /></linearGradient>
        <linearGradient id="lp-alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d4d7dd" /><stop offset="1" stopColor="#9da1a9" /></linearGradient>
        <linearGradient id="lp-floor-2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3e2616" /><stop offset="1" stopColor="#1e1209" /></linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#lp-wall-dark)" />
      <circle cx="1480" cy="120" r="520" fill="url(#lp-warm)" opacity="0.7" />
      <circle cx="800" cy="360" r="700" fill="#9fd3ff" opacity="0.08" />
      {/* screen */}
      <rect x="360" y="70" width="880" height="590" rx="28" fill="#111114" />
      <rect x="384" y="94" width="832" height="542" rx="10" fill="url(#lp-wallpaper)" />
      <rect x="384" y="94" width="832" height="20" fill="#fff" opacity="0.18" />
      <rect x="470" y="150" width="660" height="410" rx="14" fill="#f6f3ec" />
      <rect x="470" y="150" width="660" height="36" rx="14" fill="#e6e1d6" />
      {["#ef6a5e", "#f4bf4f", "#61c454"].map((c, i) => <circle key={c} cx={494 + i * 22} cy="168" r="7" fill={c} />)}
      <rect x="500" y="210" width="380" height="320" rx="10" fill="#fff" stroke="#e2ddd2" strokeWidth="2" />
      <circle cx="690" cy="330" r="62" fill="#7aa64b" />
      <path d="M660 330 L 682 352 L 724 306" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="610" y="420" width="160" height="14" rx="7" fill="#d9d3c6" />
      <rect x="640" y="446" width="100" height="10" rx="5" fill="#e6e1d6" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x="906" y={216 + i * 52} width="200" height="34" rx="8" fill="#ece7dc" />)}
      <rect x="640" y="612" width="320" height="16" rx="8" fill="#fff" opacity="0.25" />
      {/* keyboard deck */}
      <polygon points="330,660 1270,660 1400,1000 200,1000" fill="url(#lp-alu)" />
      {Array.from({ length: 5 }, (_, row) => {
        const y = 690 + row * 46, inset = 30 + row * 26, n = 14;
        const x0 = 330 - row * 25 + inset, x1 = 1270 + row * 25 - inset, w = (x1 - x0) / n;
        return Array.from({ length: n }, (_, k) => <rect key={`${row}-${k}`} x={x0 + k * w + 3} y={y} width={w - 6} height="36" rx="6" fill="#2b2c31" />);
      })}
      <rect x="640" y="924" width="320" height="64" rx="10" fill="#b8bcc4" />
      {/* desk and floor */}
      <rect y="1000" width="1600" height="60" fill="#b07a4a" />
      <rect y="996" width="1600" height="6" fill="#e1a970" />
      <rect y="1060" width="1600" height="260" fill="#6e4328" />
      <rect y="1320" width="1600" height="1080" fill="url(#lp-floor-2)" />
      {[1460, 1640, 1860, 2120].map((y) => <path key={y} d={`M0 ${y} H1600`} stroke="#1a0f07" strokeWidth="3" />)}
      <ellipse cx="800" cy="2330" rx="520" ry="50" fill="#000" opacity="0.3" />
    </svg>
  );
}

/* ---------- Close-up: his face (1600 × 900). data-face on the svg picks the expression ---------- */

const faceHair: [number, number, number][] = [[680, 330, 42], [720, 290, 46], [780, 262, 52], [850, 262, 50], [915, 290, 46], [955, 340, 40], [700, 362, 30], [982, 392, 26], [745, 248, 32], [820, 236, 36], [890, 246, 34], [660, 372, 26], [962, 300, 32], [800, 300, 36], [870, 304, 30], [640, 400, 18]];

export function Face() {
  return (
    <svg viewBox="0 0 1600 900" width="1600" height="900" aria-hidden className="lp-face block" data-face="read">
      <defs>
        <linearGradient id="lp-face-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1d2422" /><stop offset="1" stopColor="#4a3c20" /></linearGradient>
        <linearGradient id="lp-face-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b98060" /><stop offset="0.6" stopColor="#a46d4c" /><stop offset="1" stopColor="#87563a" /></linearGradient>
        <linearGradient id="lp-cyan" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#bfe9ff" stopOpacity="0.26" /><stop offset="0.55" stopColor="#bfe9ff" stopOpacity="0" /></linearGradient>
        <clipPath id="lp-rim-clip"><rect x="900" y="200" width="200" height="600" /></clipPath>
      </defs>
      <rect width="1600" height="900" fill="url(#lp-face-wall)" />
      <g filter="url(#lp-paint)">
        <polygon points="1000,60 1600,20 1600,760 1060,800" fill="#ffc45a" opacity="0.45" />
      </g>
      {/* his shadow on the wall, shaking with him */}
      <g className="lp-face-shadow" opacity="0.45" filter="url(#lp-blur-m)">
        <ellipse cx="1240" cy="440" rx="190" ry="200" fill="#2a1b0c" />
        <path d="M1000 900 Q 1040 660 1240 640 Q 1440 660 1480 900Z" fill="#2a1b0c" />
      </g>
      <circle cx="-60" cy="460" r="900" fill="#9fd8ff" opacity="0.1" />

      {/* hoodie and neck */}
      <path d="M740 596 L 742 690 Q 800 708 860 690 L 858 596Z" fill="#7f5236" />
      <path d="M430 900 Q 450 700 620 650 Q 720 622 800 640 Q 900 620 990 650 Q 1150 700 1170 900Z" fill="url(#lp-hoodie)" />
      <path d="M640 662 Q 800 732 960 662 Q 940 704 800 718 Q 660 704 640 662Z" fill="#7d6fc6" />
      <path d="M742 706 L 730 830 M862 706 L 874 830" stroke="#f5f2ff" strokeWidth="6" strokeLinecap="round" />
      <path d="M990 650 Q 1150 700 1170 900" fill="none" stroke="#ffd08a" strokeWidth="6" opacity="0.6" />

      {/* head */}
      <g className="lp-head">
        <ellipse cx="958" cy="452" rx="24" ry="36" fill="#87563a" />
        <rect x="948" y="464" width="12" height="26" rx="6" fill="#f6f6f2" />
        <path d="M650 430 Q 650 268 800 258 Q 950 262 962 420 Q 966 520 902 580 Q 852 626 790 624 Q 718 620 680 562 Q 650 520 650 430Z" fill="url(#lp-face-skin)" />
        <path d="M650 430 Q 650 268 800 258 Q 950 262 962 420 Q 966 520 902 580 Q 852 626 790 624 Q 718 620 680 562 Q 650 520 650 430Z" fill="url(#lp-cyan)" />
        <path d="M650 430 Q 650 268 800 258 Q 950 262 962 420 Q 966 520 902 580 Q 852 626 790 624" fill="none" stroke="#ffc46e" strokeWidth="9" opacity="0.75" clipPath="url(#lp-rim-clip)" />

        <ellipse cx="712" cy="526" rx="30" ry="18" fill="#e0806a" className="lp-blush" />
        <ellipse cx="876" cy="530" rx="32" ry="18" fill="#e0806a" className="lp-blush" />

        {/* eyes */}
        <g data-x="read">
          <ellipse cx="728" cy="448" rx="22" ry="12" fill="#fbf6ee" />
          <ellipse cx="852" cy="454" rx="24" ry="13" fill="#fbf6ee" />
          <circle cx="716" cy="452" r="9" fill="#1d1512" />
          <circle cx="839" cy="458" r="10" fill="#1d1512" />
          <circle cx="713" cy="448" r="2.6" fill="#dff5ff" />
          <circle cx="836" cy="454" r="2.8" fill="#dff5ff" />
          <path d="M704 440 Q 728 430 752 440 M826 446 Q 852 436 878 446" fill="none" stroke="#1d1512" strokeWidth="4" strokeLinecap="round" />
        </g>
        <g data-x="wide">
          <ellipse cx="728" cy="444" rx="24" ry="22" fill="#fbf6ee" />
          <ellipse cx="852" cy="450" rx="26" ry="24" fill="#fbf6ee" />
          <circle cx="726" cy="446" r="5" fill="#1d1512" />
          <circle cx="848" cy="452" r="5.5" fill="#1d1512" />
        </g>
        <g data-x="ouch" fill="none" stroke="#1d1512" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M706 430 L 742 446 L 706 462" />
          <path d="M874 434 L 836 452 L 874 470" />
        </g>
        {/* brows */}
        <g fill="none" stroke="#1b1412" strokeWidth="11" strokeLinecap="round">
          <path data-x="read" d="M698 394 Q 728 384 756 392 M822 398 Q 854 388 886 398" />
          <path data-x="wide" d="M698 368 Q 728 354 756 364 M822 372 Q 854 358 886 370" />
          <path data-x="ouch" d="M700 404 Q 726 398 754 382 M830 388 Q 858 402 888 410" />
        </g>
        {/* glasses */}
        <g fill="#ffffff" fillOpacity="0.06" stroke="#241c19" strokeWidth="6">
          <circle cx="728" cy="444" r="46" />
          <circle cx="852" cy="450" r="50" />
        </g>
        <path d="M774 440 Q 790 432 802 442 M902 446 L 950 440" fill="none" stroke="#241c19" strokeWidth="6" strokeLinecap="round" />
        <path d="M694 420 Q 702 404 718 400 M816 424 Q 826 408 842 404" fill="none" stroke="#dff5ff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        {/* nose */}
        <path d="M778 450 Q 772 486 752 508 Q 762 520 786 514" fill="none" stroke="#7a4a30" strokeWidth="5" strokeLinecap="round" />
        {/* mouth */}
        <path data-x="read" d="M762 562 Q 790 578 818 560" fill="none" stroke="#5b2f22" strokeWidth="6" strokeLinecap="round" />
        <ellipse data-x="wide" cx="792" cy="568" rx="14" ry="18" fill="#3a1a14" />
        <g data-x="ouch">
          {/* gritted-teeth grimace: corners pulled down */}
          <path d="M736 576 Q 792 542 850 576 Q 850 596 842 602 Q 792 584 744 602 Q 736 596 736 576Z" fill="#3a1a14" />
          <path d="M746 576 Q 792 552 840 576 L 838 594 Q 792 576 748 594Z" fill="#f7f3ea" />
          <path d="M747 585 Q 792 563 839 585" fill="none" stroke="#bdb3a0" strokeWidth="2.5" />
          <path d="M770 566 V588 M792 561 V582 M814 566 V588" stroke="#cfc7b6" strokeWidth="2" />
        </g>
        {/* hair */}
        {faceHair.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#1b1412" />)}
        {[[800, 262, 14], [728, 280, 10], [880, 252, 11], [944, 300, 9]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#4b3a33" />)}
        {/* sweat and wince lines */}
        <path className="lp-sweat" data-x="ouch" d="M944 336 Q 960 364 952 378 Q 944 390 932 378 Q 928 364 944 336Z" fill="#cdeeff" stroke="#86bfe6" strokeWidth="2.5" />
        <g data-x="ouch" stroke="#fff3d6" strokeWidth="7" strokeLinecap="round" className="lp-wince">
          <path d="M1000 268 L 1030 250" /><path d="M1012 330 L 1048 324" /><path d="M996 214 L 1016 188" />
        </g>
      </g>
      {/* hand clutching the chest */}
      <g className="lp-hand">
        <path d="M520 900 Q 560 800 640 770" stroke="url(#lp-hoodie)" strokeWidth="80" strokeLinecap="round" fill="none" />
        <path d="M620 740 Q 660 712 700 724 Q 724 734 716 756 L 700 806 Q 684 830 650 820 Q 616 806 612 776Z" fill="#a8714f" />
        <path d="M660 724 L 664 770 M680 728 L 684 774 M698 736 L 700 778" stroke="#87563a" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
