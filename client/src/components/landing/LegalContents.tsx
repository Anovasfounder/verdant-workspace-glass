"use client";

import { useEffect, useState } from "react";

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The hairline strip under a legal page's title: one link per section, read from the article's h2s. */
export function LegalContents() {
  const [items, setItems] = useState<{ id: string; label: string }[]>([]);

  useEffect(() => {
    const heads = Array.from(
      document.querySelectorAll<HTMLHeadingElement>("#legal-text h2"),
    );
    setItems(
      heads.map((h) => {
        const label = h.textContent ?? "";
        h.id ||= slug(label);
        return { id: h.id, label };
      }),
    );
  }, []);

  return (
    <nav aria-label="On this page" className="ql-legal-strip">
      <ul className="ql-wrap flex min-h-[56px] items-center gap-x-7 overflow-x-auto">
        {items.map((it) => (
          <li key={it.id} className="shrink-0">
            <a
              href={`#${it.id}`}
              className="text-[14px] font-medium text-[var(--l-soft)] transition-colors hover:text-[var(--l-ink)]"
            >
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
