import React, { useEffect } from "react";

/**
 * Official Atlassian Design System (ADS) Slide-Over Drawer.
 * Reference: https://atlassian.design/components/drawer
 */
const AdsDrawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge = null,
  children,
  footer = null,
  width = "520px",
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="ads-drawer-blanket"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Drawer"}
      onClick={onClose}
    >
      <div
        className="ads-drawer"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 flex-shrink-0"
          style={{ borderBottom: "1px solid var(--ds-border)" }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                className="text-base font-semibold truncate"
                style={{ color: "var(--ds-text)" }}
              >
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p
                className="text-xs mt-0.5 truncate"
                style={{ color: "var(--ds-text-subtle)" }}
              >
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ads-btn ads-btn-subtle px-2 py-1 text-lg leading-none flex-shrink-0"
            aria-label="Close drawer"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {children}
        </div>

        {footer && (
          <div
            className="px-4 sm:px-6 py-3 flex items-center justify-end gap-2 flex-shrink-0"
            style={{ borderTop: "1px solid var(--ds-border)" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdsDrawer;
