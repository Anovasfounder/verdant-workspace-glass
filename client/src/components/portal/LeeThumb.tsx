// Lee's 👍/👎 icons, drawn from the owner's artwork: a rounded cuff and a thick, soft-cornered hand.
// Stroke only (currentColor), so they follow the text colour in light and dark; `on` fills them
// lightly once rated. Thumbs down is the same hand flipped.
export function LeeThumb({ down, on, size = 15 }: { down?: boolean; on?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 1024 1024" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth={72}
      strokeLinecap="round" strokeLinejoin="round" style={down ? { transform: "scaleY(-1)" } : undefined}>
      <g fill={on ? "currentColor" : "none"} fillOpacity={on ? 0.18 : 0}>
        <path d="M225 415H270Q368 415 368 510V745Q368 840 270 840H225Q135 840 135 745V510Q135 415 225 415Z" />
        <path d="M340 415L448 300L497 158Q512 118 545 122Q568 125 590 137Q645 162 640 245L625 358H785Q895 358 895 470L830 750Q805 855 710 855H345" />
      </g>
    </svg>
  );
}
