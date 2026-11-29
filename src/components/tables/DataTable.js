import React, { useState, useEffect, useMemo } from "react";
import PrintPreview from "../common/PrintPreview";
import ColumnVisibilityDropdown from "../common/ColumnVisibilityDropdown";

const NUMBER_FORMATTER = new Intl.NumberFormat("en-IN");
const currencyFormatters = new Map();
const getCurrencyFormatter = (currency = "INR") => {
  if (!currencyFormatters.has(currency)) {
    currencyFormatters.set(
      currency,
      new Intl.NumberFormat("en-IN", { style: "currency", currency })
    );
  }
  return currencyFormatters.get(currency);
};

const DataTable = ({
  data = [],
  columns = [],
  title = "Data Report",
  loading = false,
  error = null,
  onEdit,
  onDelete,
  onCancel,
  onRefresh,
  enableSelection = true,
  enableExport = true,
  enablePrint = true,
  exportFileName = "data_export",
  idField = "id", // Field to use as unique identifier
  scrollToItem = null, // Item to scroll to based on identifier
  showActions = true, // Configuration to show/hide actions column
  customData = null, // Additional data for custom rendering (e.g., bill statuses)
  embedded = false, // Seamless mode when nested inside an .ads-panel
  getRowStyle = null, // Optional (item) => React.CSSProperties for custom row highlighting
}) => {
  const [sortField, setSortField] = useState(
    columns.length > 0 ? columns[0].key : ""
  );
  const [sortDirection, setSortDirection] = useState(
    columns.length > 0 ? columns[0].defaultSortDirection || "desc" : "desc"
  );
  const [selectedItems, setSelectedItems] = useState([]);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [cancellingItem, setCancellingItem] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [hiddenColumns, setHiddenColumns] = useState(() => new Set());

  const visibleColumns = useMemo(
    () => columns.filter((col) => !hiddenColumns.has(col.key)),
    [columns, hiddenColumns]
  );

  const toggleColumnVisibility = (key) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const showAllColumns = () => setHiddenColumns(new Set());

  // Memoize sorted data with column lookup hoisted outside comparator
  const sortedData = useMemo(() => {
    const column = columns.find((col) => col.key === sortField);
    const colType = column?.type;
    return [...data].sort((a, b) => {
      let aValue = a[sortField];
      let bValue = b[sortField];

      if (colType === "currency" || colType === "number") {
        aValue = parseFloat(aValue) || 0;
        bValue = parseFloat(bValue) || 0;
      } else if (colType === "date") {
        aValue = new Date(aValue);
        bValue = new Date(bValue);
      } else {
        aValue = String(aValue || "").toLowerCase();
        bValue = String(bValue || "").toLowerCase();
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [data, columns, sortField, sortDirection]);

  // O(1) lookup set for selected rows
  const selectedSet = useMemo(() => new Set(selectedItems), [selectedItems]);

  // Auto-scroll to specific item when scrollToItem changes (with proper timer cleanup)
  useEffect(() => {
    if (!scrollToItem || sortedData.length === 0) return;

    let highlightTimer = null;
    const scrollTimer = setTimeout(() => {
      const itemIndex = sortedData.findIndex(
        (item) =>
          (scrollToItem.account_id && item.account_id === scrollToItem.account_id) ||
          (scrollToItem.code && item.code === scrollToItem.code) ||
          (scrollToItem.code &&
            `${item.street_id}-${item.connection_id}` === scrollToItem.code)
      );

      if (itemIndex !== -1) {
        const rowElement = document.querySelector(`[data-row-index="${itemIndex}"]`);
        if (rowElement) {
          rowElement.scrollIntoView({ behavior: "smooth", block: "center" });
          rowElement.style.backgroundColor = "#fef3c7";
          highlightTimer = setTimeout(() => {
            rowElement.style.backgroundColor = "";
          }, 2000);
        }
      }
    }, 100);

    return () => {
      clearTimeout(scrollTimer);
      if (highlightTimer) clearTimeout(highlightTimer);
    };
  }, [scrollToItem, sortedData]);

  // Generate unique key for each row
  const getRowKey = (item, index) => {
    const id = item[idField];
    if (id !== null && id !== undefined && id !== "") {
      return String(id);
    }
    return `row-${index}`;
  };

  // Get row ID for selection (same logic as key generation)
  const getRowId = (item, index) => {
    const id = item[idField];
    if (id !== null && id !== undefined && id !== "") {
      return id;
    }
    return `row-${index}`;
  };

  // Handle sorting
  const handleSort = (field) => {
    const column = columns.find((col) => col.key === field);

    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      // Use column's default sort direction or "asc" as fallback
      setSortDirection(column?.defaultSortDirection || "asc");
    }
  };

  // Handle row selection
  const handleSelectItem = (id) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedItems.length === data.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(data.map((item, index) => getRowId(item, index)));
    }
  };

  // Handle bulk delete
  const handleBulkDelete = () => {
    if (selectedItems.length > 0 && onDelete) {
      const confirmMessage = `Are you sure you want to delete ${selectedItems.length} item(s)?`;
      if (window.confirm(confirmMessage)) {
        selectedItems.forEach((id) => {
          // Find the actual item to delete
          const itemIndex = sortedData.findIndex(
            (item, index) => getRowId(item, index) === id
          );
          if (itemIndex !== -1) {
            const actualId = sortedData[itemIndex][idField];
            if (actualId !== null && actualId !== undefined) {
              onDelete(actualId);
            }
          }
        });
        setSelectedItems([]);
      }
    }
  };

  // Format cell value based on column type
  const formatCellValue = (value, column) => {
    if (value === null || value === undefined || value === "") {
      return column.defaultValue || "-";
    }

    switch (column.type) {
      case "currency":
        return getCurrencyFormatter(column.currency || "USD").format(value);
      case "number":
        return NUMBER_FORMATTER.format(value);
      case "date":
        return new Date(value).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
          ...(column.includeTime && {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
      case "percentage":
        return `${(value * 100).toFixed(1)}%`;
      case "boolean":
        return value ? column.trueText || "Yes" : column.falseText || "No";
      default:
        return value;
    }
  };

  // Render cell content based on column type
  const renderCellContent = (item, column) => {
    const value = item[column.key];
    const formattedValue = formatCellValue(value, column);

    // Build style object for custom fonts and styling
    const customStyle = {};
    if (column.customFont) {
      customStyle.fontFamily = `'${column.customFont}', Arial, sans-serif`;
    }
    if (column.fontSize) {
      customStyle.fontSize = column.fontSize;
    }
    if (column.fontWeight) {
      customStyle.fontWeight = column.fontWeight;
    }
    if (column.color) {
      customStyle.color = column.color;
    }

    switch (column.type) {
      case "badge":
        const badgeColor =
          column.badgeColors?.[value] || "bg-gray-100 text-gray-800";
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badgeColor}`}
            style={customStyle}
          >
            {formattedValue}
          </span>
        );
      case "currency":
      case "number":
        return (
          <span className="font-mono text-right" style={customStyle}>
            {formattedValue}
          </span>
        );
      case "text-with-subtitle":
        return (
          <div>
            <div
              className="text-sm font-medium text-gray-900"
              style={customStyle}
            >
              {formattedValue}
            </div>
            {item[column.subtitleKey] && (
              <div className="text-sm text-gray-500 truncate max-w-xs">
                {item[column.subtitleKey]}
              </div>
            )}
          </div>
        );
      case "boolean":
        return (
          <span
            className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
              value ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
            }`}
            style={customStyle}
          >
            {formattedValue}
          </span>
        );
      case "link":
        return (
          <a
            href={item[column.hrefKey] || `#${value}`}
            className="text-blue-600 hover:text-blue-900 underline"
            style={customStyle}
            target={column.external ? "_blank" : "_self"}
            rel={column.external ? "noopener noreferrer" : undefined}
          >
            {formattedValue}
          </a>
        );
      case "image":
        return value ? (
          <img
            src={value}
            alt={item[column.altKey] || "Image"}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-400 text-xs">No Image</span>
          </div>
        );
      case "custom":
        // Support custom rendering function
        if (column.customRender && typeof column.customRender === 'function') {
          return column.customRender(item, customData);
        }
        return <span style={customStyle}>{formattedValue}</span>;
      default:
        return <span style={customStyle}>{formattedValue}</span>;
    }
  };

  // Export to CSV (lazily loads papaparse and revokes Blob URL)
  const handleExportCSV = async () => {
    try {
      const itemsToExport =
        selectedItems.length > 0
          ? sortedData.filter((item, index) =>
              selectedSet.has(getRowId(item, index))
            )
          : sortedData;

      if (itemsToExport.length === 0) {
        alert("No items to export");
        return;
      }

      const { default: Papa } = await import("papaparse");

      const exportableColumns = visibleColumns.filter((col) => col.key !== "actions");

      const csvData = itemsToExport.map((item) => {
        const csvRow = {};
        exportableColumns.forEach((column) => {
          if (column.key === "billing_type") {
            csvRow[column.title] = item.billing_type === "prepaid" ? "Prepaid" : "Postpaid";
          } else if (column.key === "connection_state") {
            csvRow[column.title] = item.connection_state === 1 ? "Active" : "Inactive";
          } else if (column.key === "account_state") {
            csvRow[column.title] = item.account_state === 1 ? "Active" : "Deactivated";
          } else if (column.key === "bill_status" && customData instanceof Map) {
            const st = customData.get(item.account_id);
            csvRow[column.title] = st?.label || "-";
          } else {
            csvRow[column.title] = formatCellValue(item[column.key], column);
          }
        });
        return csvRow;
      });

      const csv = Papa.unparse(csvData);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);

      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `${exportFileName}_${new Date().toISOString().split("T")[0]}.csv`
      );
      link.style.visibility = "hidden";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
      alert("Export failed. Please try again.");
    }
  };

  // Export to Word (.docx) using shared native OpenXML generator
  const handleExportWord = async () => {
    try {
      setExportLoading(true);

      const itemsToExport =
        selectedItems.length > 0
          ? sortedData.filter((item, index) =>
              selectedSet.has(getRowId(item, index))
            )
          : sortedData;

      if (itemsToExport.length === 0) {
        alert("No items to export");
        return;
      }

      const { exportTableToDocx } = await import("../../utils/wordExport");

      const exportableColumns = visibleColumns.filter((col) => col.key !== "actions");

      const headers = exportableColumns.map((col) => col.title);
      const columnOptions = exportableColumns.map((col) => ({
        align:
          col.type === "currency" || col.type === "number" ? "right" : "left",
        font: col.customFont === "Bamini" ? "Bamini" : "Calibri",
        fontSizePt: col.customFont === "Bamini" ? 12 : 10,
        bold:
          col.fontWeight === "bold" || parseInt(col.fontWeight, 10) >= 600,
      }));

      const rows = itemsToExport.map((item) =>
        exportableColumns.map((col) => {
          // Handle custom status columns cleanly as plain text
          if (col.key === "billing_type") {
            return item.billing_type === "prepaid" ? "Prepaid" : "Postpaid";
          }
          if (col.key === "connection_state") {
            return item.connection_state === 1 ? "Active" : "Inactive";
          }
          if (col.key === "account_state") {
            return item.account_state === 1 ? "Active" : "Deactivated";
          }
          if (col.key === "bill_status" && customData instanceof Map) {
            const st = customData.get(item.account_id);
            return st?.label || "-";
          }
          const formatted = formatCellValue(item[col.key], col);
          if (formatted === null || formatted === undefined) return "-";
          if (typeof formatted === "object") return String(item[col.key] ?? "-");
          return String(formatted);
        })
      );

      await exportTableToDocx({
        title,
        subtitle:
          selectedItems.length > 0
            ? `Selected Records (${itemsToExport.length})`
            : `All Records (${itemsToExport.length})`,
        headers,
        rows,
        columnOptions,
        fileName: `${exportFileName}_${new Date().toISOString().split("T")[0]}.docx`,
      });
    } catch (error) {
      console.error("Word export failed:", error);
      alert("Word export failed: " + (error?.message || "Please try again."));
    } finally {
      setExportLoading(false);
    }
  };

  // Print function
  const handlePrint = () => {
    const itemsToPrint =
      selectedItems.length > 0
        ? sortedData.filter((item, index) =>
            selectedItems.includes(getRowId(item, index))
          )
        : sortedData;

    if (itemsToPrint.length === 0) {
      alert("No items to print");
      return;
    }

    setShowPrintPreview(true);
  };

  const handleClosePrintPreview = () => {
    setShowPrintPreview(false);
  };

  const getItemsForPrint = () => {
    return selectedItems.length > 0
      ? sortedData.filter((item, index) =>
          selectedItems.includes(getRowId(item, index))
        )
      : sortedData;
  };

  // Crisp ADS SVG sort indicator (replaces loud OS emoji)
  const getSortIcon = (field) => {
    const active = sortField === field;
    if (!active) {
      return (
        <svg
          className="w-3 h-3 inline-block ml-1 opacity-45 flex-shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
        </svg>
      );
    }
    return (
      <svg
        className="w-3 h-3 inline-block ml-1 flex-shrink-0"
        style={{ color: "var(--ds-text-brand)" }}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2.5}
        aria-hidden="true"
      >
        {sortDirection === "asc" ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        )}
      </svg>
    );
  };

  // Loading state - Atlassian Style
  if (loading) {
    return (
      <div className="ds-card" style={{ textAlign: 'center', padding: 'var(--ds-space-400)' }}>
        <div className="animate-pulse" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--ds-space-150)' }}>
          <div style={{ 
            width: '20px', 
            height: '20px', 
            border: '2px solid var(--ds-border-accent-blue)', 
            borderTop: '2px solid transparent', 
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }}></div>
          <div className="ds-heading-small ds-text">Loading...</div>
        </div>
      </div>
    );
  }

  // Error state - Atlassian Style
  if (error) {
    return (
      <div 
        className="ds-card" 
        style={{ 
          backgroundColor: 'var(--ds-background-accent-red-subtler)',
          border: '1px solid var(--ds-border-accent-red)',
          padding: 'var(--ds-space-200)'
        }}
      >
        <div className="flex justify-between items-center">
          <span className="ds-body ds-text-accent-red">Error: {error}</span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              className="ds-button ds-button-danger"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  // Empty state - Atlassian Style
  if (data.length === 0) {
    return (
      <div className="ds-card" style={{ textAlign: 'center', padding: 'var(--ds-space-500)' }}>
        <div style={{ fontSize: '48px', marginBottom: 'var(--ds-space-200)', opacity: 0.3 }}>📋</div>
        <div className="ds-heading-small ds-text-subtle" style={{ marginBottom: 'var(--ds-space-200)' }}>No data found</div>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="ds-button ds-button-primary"
          >
            Refresh
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Table Container with Sticky Header — Clean ADS Styling */}
      <div
        className={`${embedded ? "" : "ads-panel"} h-full flex flex-col`}
        style={{ overflow: "hidden", backgroundColor: "var(--ds-surface)" }}
      >
        {/* Compact ADS Action Toolbar */}
        <div
          className="flex-shrink-0 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap"
          style={{
            backgroundColor: "var(--ds-surface-sunken)",
            borderBottom: "1px solid var(--ds-border)",
          }}
        >
          {!embedded ? (
            <h3 className="text-sm font-semibold ads-tabular" style={{ color: "var(--ds-text)" }}>
              {title} ({data.length})
            </h3>
          ) : (
            <span className="text-xs font-medium ads-tabular" style={{ color: "var(--ds-text-subtlest)" }}>
              {selectedItems.length > 0
                ? `${selectedItems.length} of ${data.length} selected`
                : `Showing ${data.length} ${data.length === 1 ? "record" : "records"}`}
            </span>
          )}
          <div className="flex items-center flex-wrap gap-2">
              <ColumnVisibilityDropdown
                columns={columns}
                hiddenKeys={hiddenColumns}
                onToggle={toggleColumnVisibility}
                onShowAll={showAllColumns}
              />
              {enableExport && (
                <>
                  {/* Export CSV Button - Atlassian Style */}
                  <button
                    onClick={handleExportCSV}
                    className="ds-button ds-button-secondary"
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: 'var(--ds-space-050)', 
                      backgroundColor: 'var(--ds-background-accent-green-subtle)',
                      color: 'var(--ds-text-accent-green)',
                      borderColor: 'var(--ds-border-accent-green)'
                    }}
                    title={
                      selectedItems.length > 0
                        ? `Export ${selectedItems.length} selected items to CSV`
                        : "Export all items to CSV"
                    }
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <span>CSV</span>
                  </button>

                  {/* Export Word Button - Atlassian Style */}
                  <button
                    onClick={handleExportWord}
                    disabled={exportLoading}
                    className="ds-button ds-button-primary"
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: 'var(--ds-space-050)',
                      opacity: exportLoading ? 0.6 : 1,
                      cursor: exportLoading ? 'not-allowed' : 'pointer'
                    }}
                    title={
                      selectedItems.length > 0
                        ? `Export ${selectedItems.length} selected items to Word`
                        : "Export all items to Word"
                    }
                  >
                    {exportLoading ? (
                      <svg
                        className="animate-spin h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                    ) : (
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    )}
                    <span>{exportLoading ? "Exporting..." : "Word"}</span>
                  </button>
                </>
              )}

              {enablePrint && (
                <button
                  onClick={handlePrint}
                  className="ds-button ds-button-secondary"
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 'var(--ds-space-050)',
                    backgroundColor: 'var(--ds-background-accent-purple-subtle)',
                    color: 'var(--ds-text-accent-purple)',
                    borderColor: 'var(--ds-border-accent-purple)'
                  }}
                  title={
                    selectedItems.length > 0
                      ? `Print ${selectedItems.length} selected items`
                      : "Print all items"
                  }
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                  </svg>
                  <span>Print</span>
                </button>
              )}

              {enableSelection && selectedItems.length > 0 && onDelete && (
                <button
                  onClick={handleBulkDelete}
                  className="ads-btn ads-btn-danger"
                >
                  Delete Selected ({selectedItems.length})
                </button>
              )}

              {onRefresh && (
                <button
                  onClick={onRefresh}
                  className="ads-btn ads-btn-subtle text-xs"
                  data-tooltip="Reload records from database"
                >
                  Refresh
                </button>
              )}
          </div>
        </div>

        {/* Table with Sticky Header — Clean ADS Table */}
        <div className="flex-1 overflow-auto" style={{ backgroundColor: "var(--ds-surface)" }}>
          <table className="ads-table min-w-full">
            <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--ds-surface-raised)" }}>
              <tr>
                {enableSelection && (
                  <th
                    className="w-10 text-center"
                    style={{
                      backgroundColor: "var(--ds-surface-raised)",
                      borderBottom: "2px solid var(--ds-border)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={
                        selectedItems.length === data.length && data.length > 0
                      }
                      onChange={handleSelectAll}
                      aria-label="Select all rows"
                    />
                  </th>
                )}
                {visibleColumns.map((column) => (
                  <th
                    key={column.key}
                    className={`whitespace-nowrap ${
                      column.type === "currency" || column.type === "number"
                        ? "text-right"
                        : "text-left"
                    } ${column.sortable !== false ? "cursor-pointer select-none" : ""}`}
                    style={{
                      backgroundColor: "var(--ds-surface-raised)",
                      borderBottom: "2px solid var(--ds-border)",
                      width: column.width,
                    }}
                    onClick={() =>
                      column.sortable !== false && handleSort(column.key)
                    }
                  >
                    <span className="inline-flex items-center">
                      {column.title}
                      {column.sortable !== false && getSortIcon(column.key)}
                    </span>
                  </th>
                ))}
                {showActions && (onEdit || onDelete || onCancel) && (
                  <th 
                    className="text-left ds-surface-raised"
                    style={{
                      padding: 'var(--ds-space-150) var(--ds-space-200)',
                      fontSize: 'var(--ds-font-size-075)',
                      fontWeight: 'var(--ds-font-weight-semibold)',
                      color: 'var(--ds-text-subtle)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '1px solid var(--ds-border)'
                    }}
                  >
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="ds-surface">
              {sortedData.map((item, index) => {
                const rowKey = getRowKey(item, index);
                const rowId = getRowId(item, index);

                const isSelected = selectedSet.has(rowId);
                const customRowStyle =
                  typeof getRowStyle === "function" ? getRowStyle(item) || {} : {};
                const baseBg = customRowStyle.backgroundColor || "transparent";

                return (
                  <tr
                    key={rowKey}
                    data-row-index={index}
                    className="transition-colors"
                    style={{
                      borderBottom: "1px solid var(--ds-border)",
                      ...customRowStyle,
                      backgroundColor: isSelected
                        ? "var(--ds-background-selected)"
                        : baseBg,
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor =
                          "var(--ds-background-neutral-subtle-hovered)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = baseBg;
                      }
                    }}
                  >
                    {enableSelection && (
                      <td style={{ padding: 'var(--ds-space-150) var(--ds-space-200)' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectItem(rowId)}
                          className="ds-checkbox"
                          style={{ borderRadius: 'var(--ds-border-radius-050)' }}
                        />
                      </td>
                    )}
                    {visibleColumns.map((column) => (
                      <td
                        key={column.key}
                        className={`${
                          column.wrap ? "" : "whitespace-nowrap"
                        } ${
                          column.type === "currency" || column.type === "number"
                            ? "text-right"
                            : "text-left"
                        }`}
                        style={{
                          padding: 'var(--ds-space-150) var(--ds-space-200)',
                          color: 'var(--ds-text)',
                          fontSize: 'var(--ds-font-size-100)'
                        }}
                      >
                        {renderCellContent(item, column)}
                      </td>
                    ))}
                    {showActions && (onEdit || onDelete || onCancel) && (
                      <td 
                        className="whitespace-nowrap text-right" 
                        style={{
                          padding: 'var(--ds-space-150) var(--ds-space-200)',
                          fontSize: 'var(--ds-font-size-075)',
                          fontWeight: 'var(--ds-font-weight-medium)'
                        }}
                      >
                        <div className="flex" style={{ gap: 'var(--ds-space-100)', justifyContent: 'flex-end' }}>
                          {onEdit && (
                            <button
                              onClick={() => onEdit(item)}
                              className="ds-button ds-button-link ds-text-accent-blue"
                              style={{ padding: 'var(--ds-space-050) var(--ds-space-100)' }}
                            >
                              Edit
                            </button>
                          )}
                          {onCancel && (
                            <button
                              onClick={() => {
                                const actualId = item[idField];
                                setCancellingItem(actualId);
                                setCancelReason("");
                              }}
                              className="ds-button ds-button-link ds-text-accent-orange"
                              style={{ padding: 'var(--ds-space-050) var(--ds-space-100)' }}
                              title="Cancel bill (soft delete)"
                            >
                              Cancel
                            </button>
                          )}
                          {onDelete && (
                            <button
                              onClick={() => {
                                const displayField =
                                  columns.find(
                                    (col) =>
                                      col.key === "title" || col.key === "name"
                                  )?.key || idField;
                                const actualId = item[idField];
                                if (
                                  window.confirm(
                                    `Are you sure you want to delete "${
                                      item[displayField] || "this item"
                                    }"?`
                                  )
                                ) {
                                  onDelete(actualId);
                                }
                              }}
                              className="ds-button ds-button-link ds-text-accent-red"
                              style={{ padding: 'var(--ds-space-050) var(--ds-space-100)' }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Preview Modal (uses only currently visible columns) */}
      {showPrintPreview && (
        <PrintPreview
          items={getItemsForPrint()}
          columns={visibleColumns}
          title={title}
          onClose={handleClosePrintPreview}
          onPrint={() => setShowPrintPreview(false)}
        />
      )}

      {/* Cancel Bill Dialog (ADS Modal) */}
      {cancellingItem && (
        <div className="ads-modal-blanket">
          <div className="ads-modal" style={{ maxWidth: "460px" }}>
            <div className="ads-modal-header">
              <h3 className="text-base font-semibold">Cancel Bill</h3>
              <button
                type="button"
                onClick={() => {
                  setCancellingItem(null);
                  setCancelReason("");
                }}
                className="ads-btn ads-btn-subtle px-2 py-0.5 text-lg leading-none"
              >
                ×
              </button>
            </div>
            <div className="ads-modal-body space-y-4">
              <p className="text-sm" style={{ color: "var(--ds-text-subtle)" }}>
                Are you sure you want to cancel this bill? This will mark the bill as cancelled and reverse its financial impact on the subscriber&apos;s balance.
              </p>

              <div>
                <label className="ads-label">
                  Reason for cancellation (optional)
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter reason for cancelling this bill..."
                  className="ads-input"
                  rows={3}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCancellingItem(null);
                    setCancelReason("");
                  }}
                  className="ads-btn ads-btn-default"
                >
                  Keep Bill
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCancel(cancellingItem, cancelReason);
                    setCancellingItem(null);
                    setCancelReason("");
                  }}
                  className="ads-btn ads-btn-danger"
                >
                  Cancel Bill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DataTable;
