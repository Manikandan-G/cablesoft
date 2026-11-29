import React from "react";

/**
 * Official Atlassian Design System (ADS) Empty State primitive.
 * Reference: https://atlassian.design/components/empty-state
 */
const AdsEmptyState = ({
  title = "No records found",
  description = "Try adjusting your filters or creating a new record.",
  primaryAction = null,
  secondaryAction = null,
  icon = null,
}) => {
  return (
    <div className="ads-empty-state">
      <div
        className="w-12 h-12 rounded-lg flex items-center justify-center mb-1"
        style={{
          backgroundColor: "var(--ds-background-neutral)",
          color: "var(--ds-text-subtle)",
        }}
      >
        {icon || (
          <svg
            className="w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.75}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
        )}
      </div>

      <h3
        className="text-sm font-semibold"
        style={{ color: "var(--ds-text)" }}
      >
        {title}
      </h3>
      {description && (
        <p
          className="text-xs max-w-sm leading-relaxed"
          style={{ color: "var(--ds-text-subtle)" }}
        >
          {description}
        </p>
      )}

      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};

export default AdsEmptyState;
