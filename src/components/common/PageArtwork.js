import React from "react";

export const SubscribersEmblem = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="var(--ds-surface-well)" />
    <path d="M12 29C12 22.373 17.373 17 24 17C30.627 17 36 22.373 36 29H12Z" fill="var(--ads-lime)" />
    <path d="M24 20L32 38L24 33.5L16 38L24 20Z" fill="var(--ads-blue)" />
    <circle cx="24" cy="14" r="3.5" fill="var(--ads-blue)" />
    <circle cx="12" cy="29" r="3.5" fill="var(--ads-amber)" />
    <circle cx="36" cy="29" r="3.5" fill="var(--ads-amber)" />
  </svg>
);

export const BillingEmblem = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="var(--ds-surface-well)" />
    <circle cx="13" cy="15" r="3.5" fill="var(--ads-lime)" />
    <rect x="19" y="11.5" width="14" height="7" rx="3.5" fill="var(--ads-amber)" />
    <circle cx="37" cy="15" r="3.5" fill="var(--ads-blue)" />
    <circle cx="13" cy="24.5" r="3.5" fill="var(--ads-blue)" />
    <rect x="19" y="21" width="20" height="7" rx="3.5" fill="var(--ads-purple)" />
    <rect x="10" y="30.5" width="28" height="7" rx="3.5" fill="var(--ads-amber)" />
    <circle cx="13.5" cy="34" r="2.5" fill="var(--ads-purple)" />
  </svg>
);

export const PaymentsEmblem = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="var(--ds-surface-well)" />
    <rect x="10" y="12" width="26" height="20" rx="3.5" fill="var(--ads-amber)" />
    <rect x="14" y="16" width="5" height="10" rx="2.5" fill="#FFFFFF" />
    <rect x="22" y="16.5" width="10" height="2.5" rx="1.25" fill="#FFFFFF" />
    <rect x="22" y="21.5" width="8" height="2.5" rx="1.25" fill="#FFFFFF" />
    <path d="M27 24L39 30L32.5 32.5L30 39L27 24Z" fill="var(--ads-blue)" />
  </svg>
);

export const ReportsEmblem = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="var(--ds-surface-well)" />
    <rect x="11" y="25" width="6" height="12" rx="3" fill="var(--ads-blue)" />
    <rect x="21" y="18" width="6" height="19" rx="3" fill="var(--ads-purple)" />
    <rect x="31" y="12" width="6" height="25" rx="3" fill="var(--ads-lime)" />
    <circle cx="14" cy="18" r="3" fill="var(--ads-amber)" />
  </svg>
);
