import React, { useState, useRef, useEffect } from "react";

const ColumnVisibilityDropdown = ({
  columns = [],
  hiddenKeys,
  onToggle,
  onShowAll,
  align = "right",
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const hiddenSet =
    hiddenKeys instanceof Set ? hiddenKeys : new Set(hiddenKeys || []);
  const visibleCount = columns.filter((c) => !hiddenSet.has(c.key)).length;
  const hiddenCount = columns.length - visibleCount;

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-tooltip="Show or hide table columns (also applies to Print, Word, and CSV exports)"
        className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
        style={{
          borderColor:
            hiddenCount > 0 ? "var(--ds-border-accent-blue)" : undefined,
          backgroundColor:
            hiddenCount > 0 ? "var(--ds-background-selected)" : undefined,
          color: hiddenCount > 0 ? "var(--ds-text-selected)" : undefined,
        }}
      >
        <svg
          className="w-3.5 h-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 4v16m6-16v16M4 8h16M4 16h16M4 4h16v16H4V4z"
          />
        </svg>
        <span className="ads-tabular">
          Columns ({visibleCount}/{columns.length})
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${
            align === "left" ? "left-0" : "right-0"
          } mt-2 w-60 rounded-xl py-2 z-50`}
          style={{
            backgroundColor: "var(--ds-surface-overlay)",
            border: "1px solid var(--ds-border)",
            boxShadow: "var(--ds-shadow-overlay)",
          }}
        >
          <div
            className="px-3.5 pb-2 mb-1.5 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--ds-border)" }}
          >
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--ds-text-subtlest)" }}
            >
              Visible Columns
            </span>
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={onShowAll}
                className="text-xs font-semibold hover:underline"
                style={{ color: "var(--ds-text-brand)" }}
              >
                Show all
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto px-1.5 space-y-0.5">
            {columns.map((col) => {
              const isVisible = !hiddenSet.has(col.key);
              const isLastVisible = isVisible && visibleCount <= 1;
              return (
                <label
                  key={col.key}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 select-none"
                  style={{
                    color: "var(--ds-text)",
                    opacity: isLastVisible ? 0.55 : 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isVisible}
                    disabled={isLastVisible}
                    onChange={() => onToggle(col.key)}
                    className="rounded"
                  />
                  <span className="truncate">{col.label || col.title}</span>
                </label>
              );
            })}
          </div>

          <div
            className="px-3.5 pt-2 mt-1.5 text-[11px]"
            style={{
              borderTop: "1px solid var(--ds-border)",
              color: "var(--ds-text-subtlest)",
            }}
          >
            Only checked columns are included in Print, Word &amp; CSV.
          </div>
        </div>
      )}
    </div>
  );
};

export default ColumnVisibilityDropdown;
