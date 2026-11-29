import React, { useEffect } from "react";

/**
 * Official Atlassian Design System (ADS) Modal Dialog for Confirmations.
 * Reference: https://atlassian.design/components/modal-dialog
 */
const AdsConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm action",
  message = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  appearance = "danger", // danger | warning | primary
  loading = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !loading) onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const btnClass =
    appearance === "danger"
      ? "ads-btn ads-btn-danger"
      : "ads-btn ads-btn-primary";

  return (
    <div
      className="ads-modal-blanket p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => !loading && onClose?.()}
    >
      <div
        className="ads-modal w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ads-modal-header flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {appearance === "danger" && (
              <svg
                className="w-5 h-5 flex-shrink-0"
                style={{ color: "var(--ds-text-accent-red)" }}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            <h2 className="text-base font-semibold" style={{ color: "var(--ds-text)" }}>
              {title}
            </h2>
          </div>
        </div>

        <div className="ads-modal-body">
          <p className="text-sm leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
            {message}
          </p>
        </div>

        <div className="ads-modal-footer">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="ads-btn ads-btn-subtle"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={btnClass}
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdsConfirmModal;
