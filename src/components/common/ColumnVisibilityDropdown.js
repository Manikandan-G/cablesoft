import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";

const ColumnVisibilityDropdown = ({
  columns = [],
  hiddenKeys,
  onToggle,
  onShowAll,
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, maxHeight: 280 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuWidth = 248;
    const pad = 12;

    // Prefer aligning with button's left edge, clamp inside viewport
    let left = rect.left;
    if (left + menuWidth > window.innerWidth - pad) {
      left = rect.right - menuWidth;
    }
    left = Math.max(pad, Math.min(left, window.innerWidth - menuWidth - pad));

    const spaceBelow = window.innerHeight - rect.bottom - pad;
    const spaceAbove = rect.top - pad;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

    const top = openUpward
      ? Math.max(pad, rect.top - Math.min(340, spaceAbove) - 6)
      : rect.bottom + 6;
    const maxHeight = Math.max(
      140,
      Math.min(260, (openUpward ? spaceAbove : spaceBelow) - 90)
    );

    setMenuPos({ top, left, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleOutside = (e) => {
      if (
        buttonRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  const hiddenSet =
    hiddenKeys instanceof Set ? hiddenKeys : new Set(hiddenKeys || []);
  const visibleCount = columns.filter((c) => !hiddenSet.has(c.key)).length;
  const hiddenCount = columns.length - visibleCount;

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-tooltip="Show or hide table columns (also applies to Print, Word, and CSV exports)"
        className="ads-btn ads-btn-default text-xs flex items-center gap-1.5 whitespace-nowrap"
        style={{
          padding: "5px 10px",
          borderColor:
            hiddenCount > 0 ? "var(--ds-border-accent-blue)" : undefined,
          backgroundColor:
            hiddenCount > 0 ? "var(--ds-background-selected)" : undefined,
          color: hiddenCount > 0 ? "var(--ds-text-selected)" : undefined,
        }}
      >
        <svg
          className="w-3.5 h-3.5 flex-shrink-0"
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

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="rounded-xl py-2"
            style={{
              position: "fixed",
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: "248px",
              zIndex: 99990,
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

            <div
              className="overflow-y-auto px-1.5 space-y-0.5"
              style={{ maxHeight: `${menuPos.maxHeight}px` }}
            >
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
          </div>,
          document.body
        )}
    </div>
  );
};

export default ColumnVisibilityDropdown;
