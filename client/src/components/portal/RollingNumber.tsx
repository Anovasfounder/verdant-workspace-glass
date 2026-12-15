import { useState } from "react";
import "./rolling-number.css";

const amount = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Match digits by decimal place, even when the grouping or fraction length changes. */
export function RollingNumber({ value }: { value: number }) {
  const [pair, setPair] = useState({ from: value, to: value });
  if (!Object.is(pair.to, value)) setPair({ from: pair.to, to: value });

  const text = amount.format(value);
  const previous = amount.format(pair.from);
  const point = text.includes(".") ? text.indexOf(".") : text.length;
  const oldPoint = previous.includes(".")
    ? previous.indexOf(".")
    : previous.length;
  return (
    <span className="tabular-nums">
      <span className="sr-only">{text}</span>
      <span
        aria-hidden="true"
        className={value < pair.from ? "roll-down" : undefined}
      >
        {Array.from(text, (char, i) => {
          const place = i - point;
          const old = previous[oldPoint + place];
          if (!/\d/.test(char)) return <span key={place}>{char}</span>;
          return (
            <span key={place} className="roll-slot">
              <span
                key={char}
                className={old !== char ? "roll-next" : undefined}
                data-old={old}
              >
                {char}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
