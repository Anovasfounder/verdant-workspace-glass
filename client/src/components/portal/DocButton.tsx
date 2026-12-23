import "./doc-button.css";

/** Opens Tools from the "+ New" menu. Three small documents come up out of a tray, and the front one gets signed. */
export function DocButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="doc-btn">
      <span className="min-w-0 flex-1">
        <span className="type-callout block font-semibold">Generate a doc</span>
        <span className="type-footnote block truncate opacity-70">
          Proposals to invoices
        </span>
      </span>
      <span aria-hidden className="doc-tray">
        <span className="doc-sheet" data-doc="invoice">
          <i />
          <i />
          <i />
        </span>
        <span className="doc-sheet" data-doc="contract">
          <i />
          <i />
          <i />
        </span>
        <span className="doc-sheet" data-doc="proposal">
          <i />
          <i />
          <i />
          <svg viewBox="0 0 24 10">
            <path
              pathLength={1}
              d="M2 7c2-5 4-6 4-3s-2 5 0 4 3-4 4-3-1 3 1 2 2-2 3-1 2 1 7-1"
            />
          </svg>
        </span>
      </span>
    </button>
  );
}
