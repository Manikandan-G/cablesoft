import React from "react";

const STATUS_VARIANT = {
  disconnect: "ads-lozenge-danger",
  expiring: "ads-lozenge-warning",
  normal: "ads-lozenge-success",
};

const BillStatusBadge = ({ status, showDescription = false }) => {
  if (!status) return null;

  const variant = STATUS_VARIANT[status.type] || "ads-lozenge-neutral";

  return (
    <div className="inline-flex flex-col items-center">
      <span className={`ads-lozenge ${variant}`} title={status.description}>
        {status.label}
      </span>
      {showDescription && status.description && (
        <span className="text-[11px] mt-1" style={{ color: "var(--ds-text-subtlest)" }}>
          {status.description}
        </span>
      )}
    </div>
  );
};

export default BillStatusBadge;
