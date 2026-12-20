import "./paper-stack.css";

// A bound stack opens into a fan. The clip releases before the sheets move.
export function PaperStack({
  bound,
  label,
  count = 3,
}: {
  bound: boolean;
  label?: string;
  count?: number;
}) {
  return (
    <span
      aria-hidden
      className="paper-stack"
      data-bound={bound}
      data-mini={!label}
    >
      {count > 2 && <span className="paper-leaf paper-back" />}
      {count > 1 && <span className="paper-leaf paper-middle" />}
      <span className="paper-leaf paper-front">
        {label && <b>{label}</b>}
        <span />
        <span />
        <span />
      </span>
      <span className="paper-clip" />
    </span>
  );
}
