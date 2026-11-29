import React, { useState, useEffect, useRef } from "react";
import { ReportsEmblem } from "./PageArtwork";

const formatDateForDisplay = (dateString) => {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-");
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString();
};

const ReportsFilterHeader = ({
  onFiltersChange,
  areas = [],
  streets = [],
  loading = false,
  title = "Reports",
  showExport = true,
}) => {
  const [filters, setFilters] = useState(() => {
    const today = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(today.getDate() - 30);
    return {
      code: "",
      area: "",
      street: "",
      fromDate: thirtyDaysAgo.toISOString().split("T")[0],
      toDate: today.toISOString().split("T")[0],
    };
  });

  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const exportDropdownRef = useRef(null);
  const codeDebounceRef = useRef(null);
  const didNotifyInitialRef = useRef(false);

  // Notify parent once with initial default date range
  useEffect(() => {
    if (!didNotifyInitialRef.current && onFiltersChange) {
      didNotifyInitialRef.current = true;
      onFiltersChange(filters);
    }
  }, [filters, onFiltersChange]);

  useEffect(() => {
    return () => {
      if (codeDebounceRef.current) clearTimeout(codeDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(event.target)) {
        setShowExportDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredStreets = filters.area ? streets : [];

  const handleFilterChange = (field, value) => {
    const newFilters = {
      ...filters,
      [field]: value,
      ...(field === "area" && { street: "" }),
    };

    setFilters(newFilters);

    if (onFiltersChange) {
      if (field === "code") {
        if (codeDebounceRef.current) clearTimeout(codeDebounceRef.current);
        codeDebounceRef.current = setTimeout(() => {
          onFiltersChange(newFilters);
        }, 300);
      } else {
        if (codeDebounceRef.current) clearTimeout(codeDebounceRef.current);
        onFiltersChange(newFilters);
      }
    }
  };

  const handleClearFilters = () => {
    const clearedFilters = {
      code: "",
      area: "",
      street: "",
      fromDate: filters.fromDate,
      toDate: filters.toDate,
    };
    setFilters(clearedFilters);
    if (onFiltersChange) {
      onFiltersChange(clearedFilters);
    }
  };

  const handleExport = (format = "csv") => {
    if (onFiltersChange) {
      onFiltersChange(filters, "export", format);
    }
    setShowExportDropdown(false);
  };

  const isAnyFilterActive = Boolean(filters.code || filters.area || filters.street);

  return (
    <div className="ads-panel mb-5" style={{ overflow: "visible" }}>
      {/* Colorful ADS Rovo Header Strip */}
      <div
        className="px-5 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{
          background: "var(--ads-rovo-gradient)",
          borderBottom: "1px solid var(--ds-border)",
          borderRadius: "12px 12px 0 0",
        }}
      >
        <div className="flex items-center gap-3.5">
          <ReportsEmblem size={42} />
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--ds-text)" }}>
              {title}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtle)" }}>
              Filter by subscriber, area, street, or date range and export in CSV, Word, or PDF
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {filters.fromDate && filters.toDate && (
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ads-tabular"
              style={{ backgroundColor: "var(--ds-surface)", border: "1px solid var(--ds-border)" }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ads-purple)" }} />
              <span>
                {formatDateForDisplay(filters.fromDate)} — {formatDateForDisplay(filters.toDate)}
              </span>
            </div>
          )}

          {showExport && (
            <div className="relative" ref={exportDropdownRef}>
              <button
                onClick={() => setShowExportDropdown((v) => !v)}
                disabled={loading}
                className="ads-btn ads-btn-primary"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Export</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showExportDropdown && (
                <div
                  className="absolute right-0 mt-1.5 w-52 rounded-md py-1 z-30"
                  style={{
                    backgroundColor: "var(--ds-surface-overlay)",
                    border: "1px solid var(--ds-border)",
                    boxShadow: "var(--ds-shadow-overlay)",
                  }}
                >
                  {[
                    { id: "csv", label: "Export as CSV" },
                    { id: "word", label: "Export as Word (.docx)" },
                    { id: "pdf", label: "Export as PDF" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleExport(opt.id)}
                      className="w-full text-left px-3.5 py-2 text-sm transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ color: "var(--ds-text)" }}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <div className="my-1" style={{ borderTop: "1px solid var(--ds-border)" }} />
                  <button
                    onClick={() => handleExport("collection")}
                    className="w-full text-left px-3.5 py-2 text-sm font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                    style={{ color: "var(--ds-text-brand)" }}
                  >
                    Collection Receipts
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter Controls */}
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="ads-label">Subscriber Code</label>
            <input
              type="text"
              value={filters.code}
              onChange={(e) => handleFilterChange("code", e.target.value)}
              placeholder="e.g. 1-12"
              className="ads-input"
            />
          </div>

          <div>
            <label className="ads-label">Area</label>
            <select
              value={filters.area}
              onChange={(e) => handleFilterChange("area", e.target.value)}
              className="ads-select"
            >
              <option value="">All Areas</option>
              {areas.map((area) => (
                <option key={area.id || area.name} value={area.name}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ads-label">Street</label>
            <select
              value={filters.street}
              onChange={(e) => handleFilterChange("street", e.target.value)}
              className="ads-select"
              disabled={!filters.area}
            >
              <option value="">All Streets</option>
              {filteredStreets.map((street) => (
                <option key={street.id || street.name} value={street.name}>
                  {street.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ads-label">From Date</label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => handleFilterChange("fromDate", e.target.value)}
              className="ads-input"
            />
          </div>

          <div>
            <label className="ads-label">To Date</label>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => handleFilterChange("toDate", e.target.value)}
              className="ads-input"
            />
          </div>
        </div>

        {(isAnyFilterActive || loading) && (
          <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {filters.code && (
                <span className="ads-lozenge ads-lozenge-info">Code: {filters.code}</span>
              )}
              {filters.area && (
                <span className="ads-lozenge ads-lozenge-success">Area: {filters.area}</span>
              )}
              {filters.street && (
                <span className="ads-lozenge ads-lozenge-purple">Street: {filters.street}</span>
              )}
              {isAnyFilterActive && (
                <button
                  onClick={handleClearFilters}
                  className="ads-btn ads-btn-subtle text-xs px-2 py-1"
                >
                  Clear filters
                </button>
              )}
            </div>

            {loading && (
              <div className="flex items-center gap-2 text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                <div
                  className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-t-transparent"
                  style={{ borderColor: "var(--ds-background-brand-bold)", borderTopColor: "transparent" }}
                />
                <span>Updating report...</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsFilterHeader;
