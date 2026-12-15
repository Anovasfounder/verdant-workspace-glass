// Red and green encode horizontal and vertical offsets. The middle is neutral.
// Stretch the map to the panel so opening a menu never needs a layout read.
const map = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" preserveAspectRatio="none">
  <linearGradient id="x">
    <stop stop-color="#ffff00"/><stop offset=".02" stop-color="#b0ff00"/><stop offset=".065" stop-color="#80ff00"/>
    <stop offset=".935" stop-color="#80ff00"/><stop offset=".98" stop-color="#50ff00"/><stop offset="1" stop-color="#00ff00"/>
  </linearGradient>
  <linearGradient id="y" x2="0" y2="1">
    <stop stop-color="#ffff00"/><stop offset=".02" stop-color="#ffb000"/><stop offset=".065" stop-color="#ff8000"/>
    <stop offset=".935" stop-color="#ff8000"/><stop offset=".98" stop-color="#ff5000"/><stop offset="1" stop-color="#ff0000"/>
  </linearGradient>
  <rect width="100%" height="100%" fill="url(#x)"/>
  <rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:multiply"/>
</svg>`;

export function MenuLens() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute pointer-events-none">
      <defs>
        <filter id="menu-lens" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={`data:image/svg+xml,${encodeURIComponent(map)}`} preserveAspectRatio="none" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="24" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}
