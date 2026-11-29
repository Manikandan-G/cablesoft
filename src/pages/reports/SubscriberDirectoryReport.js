import React, { useState, useMemo, useCallback } from "react";
import ColumnVisibilityDropdown from "../../components/common/ColumnVisibilityDropdown";
import PrintPreview from "../../components/common/PrintPreview";
import AdsPageHeader from "../../components/ads/AdsPageHeader";
import { AdsTableSkeleton } from "../../components/ads/AdsSkeleton";
import AdsEmptyState from "../../components/ads/AdsEmptyState";
import { exportTableToDocx } from "../../utils/wordExport";
import { saveOrShareText } from "../../utils/mobileShare";

const ALL_COLUMNS = [
  { key: "code", label: "Code", align: "left" },
  { key: "street_id", label: "Street ID", align: "left", defaultHidden: true },
  { key: "connection_id", label: "Connection ID", align: "left", defaultHidden: true },
  { key: "subscriber_name", label: "Subscriber Name", align: "left", customFont: "Bamini" },
  { key: "box_no", label: "Box No", align: "left" },
  { key: "area", label: "Area", align: "left" },
  { key: "street", label: "Street", align: "left" },
  { key: "billing_type_label", label: "Plan", align: "center" },
  { key: "connection_label", label: "Status", align: "center" },
  { key: "account_state_label", label: "Account State", align: "center", defaultHidden: true },
  { key: "subscription_amount", label: "Subscription", align: "right", type: "currency" },
  { key: "opening_balance", label: "Balance", align: "right", type: "currency" },
  { key: "advance_amount", label: "Advance", align: "right", type: "currency" },
  { key: "last_bill_date_fmt", label: "Last Bill Date", align: "center", defaultHidden: true },
];

const DEFAULT_HIDDEN_COLUMNS = ALL_COLUMNS.filter((c) => c.defaultHidden).map(
  (c) => c.key
);

const formatDateShort = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

const SubscriberDirectoryReport = ({
  loading = false,
  data = null,
  areas = [],
  streets = [],
  onRefresh,
}) => {
  const [areaFilter, setAreaFilter] = useState("");
  const [streetFilter, setStreetFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("all"); // all | postpaid | prepaid
  const [connectionFilter, setConnectionFilter] = useState("all"); // all | active | inactive
  const [accountStateFilter, setAccountStateFilter] = useState("active"); // active | all | deactivated
  const [balanceFilter, setBalanceFilter] = useState("all"); // all | due | settled | credit
  const [searchTerm, setSearchTerm] = useState("");
  const [hiddenColumns, setHiddenColumns] = useState(
    () => new Set(DEFAULT_HIDDEN_COLUMNS)
  );
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);

  const rawSubscribers = useMemo(() => {
    const list = Array.isArray(data?.data) ? data.data : [];
    return list.map((sub) => {
      const billingType =
        (sub.billing_type || "postpaid").toLowerCase() === "prepaid"
          ? "prepaid"
          : "postpaid";
      const isConnActive = Number(sub.connection_state) === 1;
      const isAcctActive = Number(sub.account_state) !== 0;
      return {
        ...sub,
        code: `${sub.street_id ?? ""}-${sub.connection_id ?? ""}`,
        billing_type_norm: billingType,
        billing_type_label: billingType === "prepaid" ? "Prepaid" : "Postpaid",
        connection_active: isConnActive,
        connection_label: isConnActive ? "Active" : "Inactive",
        account_active: isAcctActive,
        account_state_label: isAcctActive ? "Active" : "Deactivated",
        last_bill_date_fmt: formatDateShort(sub.last_bill_date),
        subscription_amount: Number(sub.subscription_amount) || 0,
        opening_balance: Number(sub.opening_balance) || 0,
        advance_amount: Number(sub.advance_amount) || 0,
      };
    });
  }, [data]);

  // Distinct areas from both props and subscriber records
  const areaOptions = useMemo(() => {
    const set = new Set();
    (areas || []).forEach((a) => {
      const name = typeof a === "string" ? a : a?.name;
      if (name) set.add(name);
    });
    rawSubscribers.forEach((s) => {
      if (s.area) set.add(s.area);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [areas, rawSubscribers]);

  // Cascading street options based on selected area
  const streetOptions = useMemo(() => {
    const set = new Set();
    if (areaFilter) {
      const matchedArea = (areas || []).find(
        (a) => (typeof a === "string" ? a : a?.name) === areaFilter
      );
      if (matchedArea && typeof matchedArea === "object" && matchedArea.id != null) {
        (streets || []).forEach((st) => {
          if (st?.area_id === matchedArea.id && st?.name) set.add(st.name);
        });
      }
      rawSubscribers.forEach((s) => {
        if (s.area === areaFilter && s.street) set.add(s.street);
      });
    } else {
      (streets || []).forEach((st) => {
        const name = typeof st === "string" ? st : st?.name;
        if (name) set.add(name);
      });
      rawSubscribers.forEach((s) => {
        if (s.street) set.add(s.street);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [areaFilter, areas, streets, rawSubscribers]);

  const handleAreaChange = useCallback((nextArea) => {
    setAreaFilter(nextArea);
    setStreetFilter("");
  }, []);

  const hasActiveFilters =
    areaFilter !== "" ||
    streetFilter !== "" ||
    planFilter !== "all" ||
    connectionFilter !== "all" ||
    accountStateFilter !== "active" ||
    balanceFilter !== "all" ||
    searchTerm.trim() !== "";

  const clearFilters = useCallback(() => {
    setAreaFilter("");
    setStreetFilter("");
    setPlanFilter("all");
    setConnectionFilter("all");
    setAccountStateFilter("active");
    setBalanceFilter("all");
    setSearchTerm("");
  }, []);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rawSubscribers.filter((sub) => {
      if (accountStateFilter === "active" && !sub.account_active) return false;
      if (accountStateFilter === "deactivated" && sub.account_active) return false;

      if (areaFilter && sub.area !== areaFilter) return false;
      if (streetFilter && sub.street !== streetFilter) return false;

      if (planFilter !== "all" && sub.billing_type_norm !== planFilter) return false;

      if (connectionFilter === "active" && !sub.connection_active) return false;
      if (connectionFilter === "inactive" && sub.connection_active) return false;

      if (balanceFilter === "due" && sub.opening_balance <= 0) return false;
      if (balanceFilter === "settled" && sub.opening_balance !== 0) return false;
      if (balanceFilter === "credit" && sub.opening_balance >= 0) return false;

      if (q) {
        const hay = `${sub.code} ${sub.subscriber_name || ""} ${sub.box_no || ""} ${
          sub.area || ""
        } ${sub.street || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    rawSubscribers,
    accountStateFilter,
    areaFilter,
    streetFilter,
    planFilter,
    connectionFilter,
    balanceFilter,
    searchTerm,
  ]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let inactiveCount = 0;
    let postpaidCount = 0;
    let prepaidCount = 0;
    let totalSubscription = 0;
    let totalBalance = 0;
    let totalAdvance = 0;

    for (const sub of filteredRows) {
      if (sub.connection_active) activeCount++;
      else inactiveCount++;

      if (sub.billing_type_norm === "prepaid") prepaidCount++;
      else postpaidCount++;

      totalSubscription += sub.subscription_amount;
      totalBalance += sub.opening_balance;
      totalAdvance += sub.advance_amount;
    }

    return {
      total: filteredRows.length,
      activeCount,
      inactiveCount,
      postpaidCount,
      prepaidCount,
      totalSubscription,
      totalBalance,
      totalAdvance,
    };
  }, [filteredRows]);

  const visibleColumns = useMemo(
    () => ALL_COLUMNS.filter((c) => !hiddenColumns.has(c.key)),
    [hiddenColumns]
  );

  const handleToggleColumn = useCallback((colKey) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(colKey)) next.delete(colKey);
      else next.add(colKey);
      return next;
    });
  }, []);

  const handleShowAllColumns = useCallback(() => {
    setHiddenColumns(new Set());
  }, []);

  // Build active filter description for print title & Word metadata
  const filterDescription = useMemo(() => {
    const parts = [];
    if (areaFilter) parts.push(`Area: ${areaFilter}`);
    if (streetFilter) parts.push(`Street: ${streetFilter}`);
    if (planFilter !== "all") {
      parts.push(`Plan: ${planFilter === "prepaid" ? "Prepaid" : "Postpaid"}`);
    }
    if (connectionFilter !== "all") {
      parts.push(`Connection: ${connectionFilter === "active" ? "Active" : "Inactive"}`);
    }
    if (accountStateFilter === "all") parts.push("Accounts: All (Incl. Deactivated)");
    else if (accountStateFilter === "deactivated") parts.push("Accounts: Deactivated Only");
    if (balanceFilter !== "all") {
      const balMap = { due: "Outstanding Due", settled: "Settled", credit: "In Credit" };
      parts.push(`Balance: ${balMap[balanceFilter]}`);
    }
    if (searchTerm.trim()) parts.push(`Search: "${searchTerm.trim()}"`);
    return parts.length > 0 ? parts.join(" • ") : "All Active Accounts";
  }, [
    areaFilter,
    streetFilter,
    planFilter,
    connectionFilter,
    accountStateFilter,
    balanceFilter,
    searchTerm,
  ]);

  // Build footer row object keyed by column.key, never putting English text in Bamini column
  const footerRowData = useMemo(() => {
    const row = {};
    const nonBaminiCols = visibleColumns.filter((c) => c.customFont !== "Bamini");
    const firstLabelCol = nonBaminiCols[0]?.key;

    // Pick a dedicated column for Active/Inactive breakdown
    const statusTargetCol =
      visibleColumns.find((c) => c.key === "connection_label")?.key ||
      visibleColumns.find((c) => c.key === "billing_type_label")?.key ||
      visibleColumns.find((c) => c.key === "street")?.key ||
      visibleColumns.find((c) => c.key === "area")?.key ||
      visibleColumns.find((c) => c.key === "box_no")?.key ||
      null;

    visibleColumns.forEach((col) => {
      row[col.key] = "";
    });

    if (firstLabelCol) {
      row[firstLabelCol] = `TOTAL (${stats.total})`;
    }

    const activeInactiveText = `Active: ${stats.activeCount} | Inactive: ${stats.inactiveCount}`;
    if (statusTargetCol && statusTargetCol !== firstLabelCol) {
      row[statusTargetCol] = activeInactiveText;
    } else if (firstLabelCol) {
      row[firstLabelCol] = `TOTAL: ${stats.total} (${activeInactiveText})`;
    }

    if (!hiddenColumns.has("subscription_amount")) {
      row.subscription_amount = formatCurrency(stats.totalSubscription);
    }
    if (!hiddenColumns.has("opening_balance")) {
      row.opening_balance = formatCurrency(stats.totalBalance);
    }
    if (!hiddenColumns.has("advance_amount")) {
      row.advance_amount = formatCurrency(stats.totalAdvance);
    }

    return row;
  }, [visibleColumns, hiddenColumns, stats]);

  const printCustomSummary = useMemo(
    () => [
      { label: "Total Subscribers", value: String(stats.total) },
      { label: "Active", value: String(stats.activeCount) },
      { label: "Inactive", value: String(stats.inactiveCount) },
      {
        label: "Plan Split",
        value: `Postpaid: ${stats.postpaidCount} | Prepaid: ${stats.prepaidCount}`,
      },
      { label: "Total Subscription", value: formatCurrency(stats.totalSubscription) },
      { label: "Total Balance", value: formatCurrency(stats.totalBalance) },
      { label: "Total Advance", value: formatCurrency(stats.totalAdvance) },
    ],
    [stats]
  );

  const printColumns = useMemo(
    () =>
      visibleColumns.map((col) => ({
        key: col.key,
        title: col.label,
        align: col.align,
        type: col.type,
        customFont: col.customFont,
      })),
    [visibleColumns]
  );

  const handleExportCSV = useCallback(() => {
    if (filteredRows.length === 0) return;

    const escapeCsv = (val) => {
      const s = val === null || val === undefined ? "" : String(val);
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const headers = visibleColumns.map((c) => escapeCsv(c.label)).join(",");
    const bodyLines = filteredRows.map((row) =>
      visibleColumns
        .map((col) => {
          const val = row[col.key];
          return escapeCsv(val);
        })
        .join(",")
    );

    const footerLine = visibleColumns
      .map((col) => escapeCsv(footerRowData[col.key] ?? ""))
      .join(",");

    const csvContent = "\uFEFF" + [headers, ...bodyLines, footerLine].join("\n");
    const fileName = `subscriber_report_${new Date().toISOString().split("T")[0]}.csv`;
    saveOrShareText(csvContent, fileName, "text/csv;charset=utf-8;", "Subscriber Report (CSV)");
  }, [filteredRows, visibleColumns, footerRowData]);

  const handleExportWord = useCallback(async () => {
    if (filteredRows.length === 0) return;
    setExportingWord(true);
    try {
      const headers = visibleColumns.map((c) => c.label);
      const columnOptions = visibleColumns.map((c) => ({
        align: c.align || "left",
        font: c.customFont === "Bamini" ? "Bamini" : "Calibri",
      }));

      const rows = filteredRows.map((row) =>
        visibleColumns.map((col) => {
          if (col.type === "currency") return formatCurrency(row[col.key]);
          return row[col.key] ?? "";
        })
      );

      // Append final Total / Active / Inactive row
      rows.push(visibleColumns.map((col) => footerRowData[col.key] ?? ""));

      await exportTableToDocx({
        title: "Subscriber Report",
        subtitle: filterDescription,
        metaLines: [
          `Total: ${stats.total}  |  Active: ${stats.activeCount}  |  Inactive: ${stats.inactiveCount}  |  Postpaid: ${stats.postpaidCount}  |  Prepaid: ${stats.prepaidCount}`,
          `Total Subscription: ${formatCurrency(stats.totalSubscription)}  |  Total Balance: ${formatCurrency(stats.totalBalance)}  |  Total Advance: ${formatCurrency(stats.totalAdvance)}`,
        ],
        headers,
        rows,
        columnOptions,
        fileName: `subscriber_report_${new Date().toISOString().split("T")[0]}`,
      });
    } catch (error) {
      console.error("Word export failed:", error);
      alert("Failed to export Word document. Please try again.");
    } finally {
      setExportingWord(false);
    }
  }, [filteredRows, visibleColumns, footerRowData, filterDescription, stats]);

  const activePct =
    stats.total > 0 ? Math.round((stats.activeCount / stats.total) * 100) : 0;
  const inactivePct =
    stats.total > 0 ? Math.round((stats.inactiveCount / stats.total) * 100) : 0;

  return (
    <div className="min-w-0 max-w-full">
      {/* Official ADS Page Header */}
      <AdsPageHeader
        breadcrumbs={[{ label: "Reports" }, { label: "Subscriber Report" }]}
        title="Subscriber Report"
        subtitle="Filter subscribers by area, street, plan type, connection status, and balance — print or export with Active & Inactive totals"
        actions={
          <>
            <ColumnVisibilityDropdown
              columns={ALL_COLUMNS}
              hiddenKeys={hiddenColumns}
              onToggle={handleToggleColumn}
              onShowAll={handleShowAllColumns}
            />
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                data-tooltip="Reload subscriber records from database"
                className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
              >
                <svg
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredRows.length === 0}
              data-tooltip="Download filtered report with Total row as CSV"
              className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportWord}
              disabled={filteredRows.length === 0 || exportingWord}
              data-tooltip="Download filtered report with Total row as Word (.docx)"
              className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
            >
              {exportingWord ? "Exporting..." : "Word"}
            </button>
            <button
              type="button"
              onClick={() => setShowPrintPreview(true)}
              disabled={filteredRows.length === 0}
              data-tooltip="Open print preview with Total, Active, and Inactive footer row"
              className="ads-btn ads-btn-primary text-xs flex items-center gap-1.5"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
              Print
            </button>
          </>
        }
      />

      <div className="p-3 sm:p-5 lg:p-6 pb-8 space-y-4 sm:space-y-5 min-w-0 max-w-full">

      {/* Filters Panel */}
      <div className="ads-panel">
        <div className="ads-panel-header flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
              Filters
            </span>
            {hasActiveFilters && (
              <span className="ads-lozenge ads-lozenge-inprogress">
                Filtered
              </span>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold hover:underline"
              style={{ color: "var(--ds-text-brand)" }}
            >
              Reset all filters
            </button>
          )}
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {/* Area */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Area
            </label>
            <select
              value={areaFilter}
              onChange={(e) => handleAreaChange(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="">All Areas</option>
              {areaOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Street */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Street
            </label>
            <select
              value={streetFilter}
              onChange={(e) => setStreetFilter(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="">All Streets</option>
              {streetOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Plan Type */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Plan Type
            </label>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="all">All Plans</option>
              <option value="postpaid">Postpaid</option>
              <option value="prepaid">Prepaid</option>
            </select>
          </div>

          {/* Connection Status */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Connection
            </label>
            <select
              value={connectionFilter}
              onChange={(e) => setConnectionFilter(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="all">Active &amp; Inactive</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {/* Account State */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Account State
            </label>
            <select
              value={accountStateFilter}
              onChange={(e) => setAccountStateFilter(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="active">Active Accounts</option>
              <option value="all">All Accounts</option>
              <option value="deactivated">Deactivated Only</option>
            </select>
          </div>

          {/* Balance */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Balance
            </label>
            <select
              value={balanceFilter}
              onChange={(e) => setBalanceFilter(e.target.value)}
              className="ads-select w-full text-xs"
            >
              <option value="all">All Balances</option>
              <option value="due">Outstanding (&gt; ₹0)</option>
              <option value="settled">Settled (₹0)</option>
              <option value="credit">In Credit (&lt; ₹0)</option>
            </select>
          </div>

          {/* Search */}
          <div>
            <label
              className="block text-[11px] font-semibold uppercase tracking-wide mb-1"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              Search
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Code, name, box no..."
              className="ads-input w-full text-xs"
            />
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <div
          className="ads-panel p-3.5"
          style={{ backgroundColor: "var(--ds-surface-raised)" }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
            Total Subscribers
          </div>
          <div className="text-2xl font-bold mt-1 ads-tabular" style={{ color: "var(--ds-text)" }}>
            {stats.total}
          </div>
          <div className="text-[11px] mt-1 ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
            {stats.postpaidCount} Postpaid · {stats.prepaidCount} Prepaid
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setConnectionFilter((prev) => (prev === "active" ? "all" : "active"))
          }
          data-tooltip="Click to filter Active connections"
          className="ads-panel p-3.5 text-left transition-all cursor-pointer"
          style={{
            backgroundColor:
              connectionFilter === "active"
                ? "var(--ds-background-selected)"
                : "var(--ds-surface-raised)",
            borderColor:
              connectionFilter === "active"
                ? "var(--ds-border-accent-blue)"
                : undefined,
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: "var(--ads-lime)" }} />
            Active
          </div>
          <div className="text-2xl font-bold mt-1 ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
            {stats.activeCount}
          </div>
          <div className="text-[11px] mt-1 ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
            {activePct}% of shown
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setConnectionFilter((prev) => (prev === "inactive" ? "all" : "inactive"))
          }
          data-tooltip="Click to filter Inactive connections"
          className="ads-panel p-3.5 text-left transition-all cursor-pointer"
          style={{
            backgroundColor:
              connectionFilter === "inactive"
                ? "var(--ds-background-accent-orange-subtler)"
                : "var(--ds-surface-raised)",
            borderColor:
              connectionFilter === "inactive" ? "var(--ads-amber)" : undefined,
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: "var(--ads-amber)" }} />
            Inactive
          </div>
          <div className="text-2xl font-bold mt-1 ads-tabular" style={{ color: "var(--ds-text-accent-orange)" }}>
            {stats.inactiveCount}
          </div>
          <div className="text-[11px] mt-1 ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
            {inactivePct}% of shown
          </div>
        </button>

        <div
          className="ads-panel p-3.5"
          style={{ backgroundColor: "var(--ds-surface-raised)" }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
            Monthly Subscription
          </div>
          <div className="text-2xl font-bold mt-1 ads-tabular" style={{ color: "var(--ds-text)" }}>
            {formatCurrency(stats.totalSubscription)}
          </div>
          <div className="text-[11px] mt-1 ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
            Advance: {formatCurrency(stats.totalAdvance)}
          </div>
        </div>

        <div
          className="ads-panel p-3.5 col-span-2 md:col-span-1"
          style={{ backgroundColor: "var(--ds-surface-raised)" }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>
            Total Balance
          </div>
          <div
            className="text-2xl font-bold mt-1 ads-tabular"
            style={{
              color:
                stats.totalBalance > 0
                  ? "var(--ds-text-accent-red)"
                  : stats.totalBalance < 0
                  ? "var(--ds-text-accent-green)"
                  : "var(--ds-text)",
            }}
          >
            {formatCurrency(stats.totalBalance)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: "var(--ds-text-subtle)" }}>
            {stats.totalBalance > 0
              ? "Net outstanding due"
              : stats.totalBalance < 0
              ? "Net customer credit"
              : "All settled"}
          </div>
        </div>
      </div>

      {/* Data Table Panel */}
      <div className="ads-panel overflow-hidden">
        <div className="ads-panel-header flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold" style={{ color: "var(--ds-text)" }}>
              Subscribers ({stats.total})
            </h2>
            <span
              className="text-xs truncate max-w-md"
              style={{ color: "var(--ds-text-subtle)" }}
            >
              {filterDescription}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ColumnVisibilityDropdown
              columns={ALL_COLUMNS}
              hiddenKeys={hiddenColumns}
              onToggle={handleToggleColumn}
              onShowAll={handleShowAllColumns}
            />
          </div>
        </div>

        {loading ? (
          <AdsTableSkeleton rows={6} />
        ) : filteredRows.length === 0 ? (
          <AdsEmptyState
            title="No subscribers match the selected filters"
            description="Try clearing or adjusting your area, street, plan, or balance filters."
            primaryAction={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ads-btn ads-btn-default text-xs"
                >
                  Reset filters
                </button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Mobile Card List View (< md) */}
            <div className="md:hidden p-3 space-y-2.5">
              {filteredRows.map((sub) => (
                <div
                  key={sub.id ?? `${sub.code}-${sub.box_no}`}
                  className={`ads-mobile-card ${!sub.connection_active ? "inactive" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                          {sub.code}
                        </span>
                        <span
                          className={`ads-lozenge ${
                            sub.billing_type_norm === "prepaid"
                              ? "ads-lozenge-moved"
                              : "ads-lozenge-inprogress"
                          }`}
                        >
                          {sub.billing_type_label}
                        </span>
                        <span
                          className={`ads-lozenge ${
                            sub.connection_active
                              ? "ads-lozenge-success"
                              : "ads-lozenge-removed"
                          }`}
                        >
                          {sub.connection_label}
                        </span>
                      </div>
                      <div className="subscriber-name font-medium mt-1 truncate" style={{ color: "var(--ds-text)" }}>
                        {sub.subscriber_name || "-"}
                      </div>
                      <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--ds-text-subtle)" }}>
                        Box {sub.box_no || "-"} · {sub.area || "-"} · {sub.street || "-"}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 ads-tabular">
                      <div className="text-xs font-semibold" style={{ color: "var(--ds-text)" }}>
                        {formatCurrency(sub.subscription_amount)}
                      </div>
                      <div
                        className="text-[11px] font-semibold mt-0.5"
                        style={{
                          color:
                            sub.opening_balance > 0
                              ? "var(--ds-text-accent-red)"
                              : sub.opening_balance < 0
                              ? "var(--ds-text-accent-green)"
                              : "var(--ds-text-subtlest)",
                        }}
                      >
                        Bal: {formatCurrency(sub.opening_balance)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Mobile Total Footer Summary Card */}
              <div
                className="p-3 rounded-md text-xs space-y-1 ads-tabular"
                style={{
                  backgroundColor: "var(--ds-surface-sunken)",
                  border: "1px solid var(--ds-border-bold)",
                  color: "var(--ds-text)",
                }}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>TOTAL ({stats.total})</span>
                  <span>Active: {stats.activeCount} · Inactive: {stats.inactiveCount}</span>
                </div>
                <div className="flex items-center justify-between" style={{ color: "var(--ds-text-subtle)" }}>
                  <span>Subscription: {formatCurrency(stats.totalSubscription)}</span>
                  <span>Balance: {formatCurrency(stats.totalBalance)}</span>
                </div>
              </div>
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="ads-table w-full">
              <thead>
                <tr>
                  {visibleColumns.map((col) => (
                    <th
                      key={col.key}
                      className={
                        col.align === "right"
                          ? "text-right"
                          : col.align === "center"
                          ? "text-center"
                          : "text-left"
                      }
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((sub) => {
                  const isInactive = !sub.connection_active;
                  return (
                    <tr
                      key={sub.id ?? `${sub.code}-${sub.box_no}`}
                      style={
                        isInactive
                          ? {
                              backgroundColor:
                                "var(--ds-background-accent-orange-subtler)",
                              boxShadow: "inset 3px 0 0 var(--ads-amber)",
                            }
                          : undefined
                      }
                    >
                      {visibleColumns.map((col) => {
                        if (col.key === "subscriber_name") {
                          return (
                            <td key={col.key} className="subscriber-name font-medium">
                              {sub.subscriber_name || "-"}
                            </td>
                          );
                        }
                        if (col.key === "billing_type_label") {
                          return (
                            <td key={col.key} className="text-center">
                              <span
                                className={`ads-lozenge ${
                                  sub.billing_type_norm === "prepaid"
                                    ? "ads-lozenge-moved"
                                    : "ads-lozenge-inprogress"
                                }`}
                              >
                                {sub.billing_type_label}
                              </span>
                            </td>
                          );
                        }
                        if (col.key === "connection_label") {
                          return (
                            <td key={col.key} className="text-center">
                              <span
                                className={`ads-lozenge ${
                                  sub.connection_active
                                    ? "ads-lozenge-success"
                                    : "ads-lozenge-removed"
                                }`}
                              >
                                {sub.connection_label}
                              </span>
                            </td>
                          );
                        }
                        if (col.key === "account_state_label") {
                          return (
                            <td key={col.key} className="text-center">
                              <span
                                className={`ads-lozenge ${
                                  sub.account_active
                                    ? "ads-lozenge-success"
                                    : "ads-lozenge-default"
                                }`}
                              >
                                {sub.account_state_label}
                              </span>
                            </td>
                          );
                        }
                        if (col.type === "currency") {
                          return (
                            <td
                              key={col.key}
                              className="text-right ads-tabular font-medium"
                            >
                              {formatCurrency(sub[col.key])}
                            </td>
                          );
                        }
                        return (
                          <td
                            key={col.key}
                            className={
                              col.key === "code" || col.key === "box_no"
                                ? "ads-tabular font-semibold"
                                : ""
                            }
                          >
                            {sub[col.key] || "-"}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr
                  style={{
                    backgroundColor: "var(--ds-surface-sunken)",
                    borderTop: "2px solid var(--ds-border)",
                    fontWeight: 700,
                  }}
                >
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-2.5 px-3 text-xs ads-tabular ${
                        col.align === "right"
                          ? "text-right"
                          : col.align === "center"
                          ? "text-center"
                          : "text-left"
                      }`}
                      style={{ color: "var(--ds-text)" }}
                    >
                      {footerRowData[col.key] || ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Print Preview Modal */}
      {showPrintPreview && (
        <PrintPreview
          items={filteredRows}
          columns={printColumns}
          title={`Subscriber Report — ${filterDescription}`}
          footerRow={footerRowData}
          customSummary={printCustomSummary}
          onClose={() => setShowPrintPreview(false)}
        />
      )}
      </div>
    </div>
  );
};

export default SubscriberDirectoryReport;
