import React from "react";

/**
 * Official Atlassian Design System (ADS) Page Header primitive.
 * Reference: https://atlassian.design/components/page-header
 */
const AdsPageHeader = ({
  breadcrumbs = [],
  title,
  subtitle,
  actions = null,
  bottomBar = null,
}) => {
  return (
    <header
      className="ads-page-header"
      style={{
        backgroundColor: "var(--ds-surface)",
        borderBottom: "1px solid var(--ds-border)",
      }}
    >
      {breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="ads-breadcrumb">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.label || idx}>
                {idx > 0 && (
                  <span style={{ color: "var(--ds-text-subtlest)" }} aria-hidden="true">
                    /
                  </span>
                )}
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="hover:underline"
                    style={{ color: "var(--ds-text-subtle)" }}
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    style={{
                      color: isLast ? "var(--ds-text-subtle)" : "var(--ds-text-subtlest)",
                      fontWeight: isLast ? 500 : 400,
                    }}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0">
        <div className="min-w-0 max-w-full">
          <h1 className="ads-page-title truncate">{title}</h1>
          {subtitle && <p className="ads-page-subtitle">{subtitle}</p>}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-full">
            {actions}
          </div>
        )}
      </div>

      {bottomBar && <div className="mt-3">{bottomBar}</div>}
    </header>
  );
};

export default AdsPageHeader;
