import React from "react";

/**
 * Official Atlassian Design System (ADS) Skeleton loaders.
 */
export const AdsKpiSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="ads-panel p-4 space-y-2.5"
        style={{ backgroundColor: "var(--ds-surface-raised)" }}
      >
        <div className="ads-skeleton h-3 w-24" />
        <div className="ads-skeleton h-7 w-20" />
        <div className="ads-skeleton h-3 w-28" />
      </div>
    ))}
  </div>
);

export const AdsTableSkeleton = ({ rows = 6 }) => (
  <div className="p-4 space-y-3">
    <div className="ads-skeleton h-8 w-full" />
    {Array.from({ length: rows }).map((_, idx) => (
      <div key={idx} className="grid grid-cols-4 gap-3">
        <div className="ads-skeleton h-5 col-span-1" />
        <div className="ads-skeleton h-5 col-span-1" />
        <div className="ads-skeleton h-5 col-span-1" />
        <div className="ads-skeleton h-5 col-span-1" />
      </div>
    ))}
  </div>
);

export default AdsTableSkeleton;
