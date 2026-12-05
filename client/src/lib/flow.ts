// Layout maths for the project-timeline flow canvas (pure, tested in src/test/flow.test.ts).

export interface FlowNodePos { x: number; y: number }
export interface FlowLayout { compact: boolean; nodeW: number; nodeH: number; width: number; height: number; nodes: FlowNodePos[]; paths: string[]; starts: FlowNodePos[]; ends: FlowNodePos[] }

export const NODE_H = 112;
const PAD = 18;
const AVATAR_ROOM = 92; // space on the right for an attached avatar + its label
const TOOLBAR_ROOM = 84;
const COMPACT_BELOW = 400;
const ZIG = 24; // sideways shift between cards in compact mode // floating toolbar at the bottom of the canvas

/**
 * Zig-zag layout: nodes alternate left / right going down, joined by curved connectors.
 * Going right, a connector leaves the bottom-left of a node and curves into the status tag
 * on the next node's top-left (like a flow chart); going left it drops into the top-right.
 */
export function flowLayout(count: number, width: number): FlowLayout {
  // Narrow canvases (phones): cards take the full width with a small zig-zag and the
  // avatar sits on the card's corner instead of in a column beside it.
  const compact = width < COMPACT_BELOW;
  const nodeW = compact ? Math.max(140, width - PAD * 2 - ZIG) : Math.round(Math.min(300, Math.max(180, width - PAD - AVATAR_ROOM)));
  const step = width < 480 ? 158 : 172;
  const leftX = PAD;
  const rightX = compact ? PAD + ZIG : Math.max(leftX, width - nodeW - AVATAR_ROOM);
  const nodes = Array.from({ length: count }, (_, i) => ({ x: i % 2 ? rightX : leftX, y: 40 + i * step }));
  const paths: string[] = []; const starts: FlowNodePos[] = []; const ends: FlowNodePos[] = [];
  for (let i = 0; i < count - 1; i++) {
    const a = nodes[i]!, b = nodes[i + 1]!;
    const s = { x: a.x + 44, y: a.y + NODE_H };
    let e: FlowNodePos, d: string;
    if (b.x >= a.x) {
      e = { x: b.x - 10, y: b.y - 4 }; // left end of the next node's tag
      d = `M${s.x},${s.y} C${s.x},${s.y + (e.y - s.y) * 0.75} ${e.x - 46},${e.y} ${e.x},${e.y}`;
    } else {
      e = { x: b.x + nodeW - 36, y: b.y };
      d = `M${s.x},${s.y} C${s.x},${s.y + 40} ${e.x},${e.y - 40} ${e.x},${e.y}`;
    }
    paths.push(d); starts.push(s); ends.push(e);
  }
  const height = (nodes.at(-1)?.y ?? 0) + NODE_H + TOOLBAR_ROOM;
  return { compact, nodeW, nodeH: NODE_H, width, height, nodes, paths, starts, ends };
}

/** Keeps a zoomed canvas from being dragged completely out of view. */
export function clampPan(x: number, y: number, scale: number, view: { w: number; h: number }, content: { w: number; h: number }) {
  const minX = Math.min(0, view.w - content.w * scale) - 40, minY = Math.min(0, view.h - content.h * scale) - 40;
  return { x: Math.max(minX, Math.min(40, x)), y: Math.max(minY, Math.min(40, y)) };
}
