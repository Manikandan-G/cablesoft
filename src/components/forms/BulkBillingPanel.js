import React, { useState, useEffect, useMemo, useCallback } from "react";
import { DatabaseService } from "../../services/databaseService";
import { getLocalDateString, roundCurrency } from "../../utils/dateUtils";
import ColumnVisibilityDropdown from "../common/ColumnVisibilityDropdown";

const BULK_COLUMNS = [
  { key: "code", label: "Code" },
  { key: "subscriber", label: "Subscriber Name" },
  { key: "plan_type", label: "Plan Type" },
  { key: "location", label: "Area & Street" },
  { key: "monthly_plan", label: "Monthly Plan" },
  { key: "balance", label: "Current Balance" },
  { key: "credit", label: "Credit Applied" },
  { key: "status", label: "Status" },
];

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

const getDefaultDates = () => {
  const now = new Date();
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  return {
    billDate: getLocalDateString(now),
    dueDate: getLocalDateString(due),
  };
};

const BulkBillingPanel = ({ onSuccess, onError }) => {
  const [subscribers, setSubscribers] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  // Billing parameters
  const [billDate, setBillDate] = useState(() => getDefaultDates().billDate);
  const [dueDate, setDueDate] = useState(() => getDefaultDates().dueDate);
  const [skipAlreadyBilled, setSkipAlreadyBilled] = useState(true);

  // Filters
  const [areaFilter, setAreaFilter] = useState("");
  const [streetFilter, setStreetFilter] = useState("");
  const [connectionFilter, setConnectionFilter] = useState("connected"); // connected | all_active | disconnected
  const [billingTypeFilter, setBillingTypeFilter] = useState("all"); // all | postpaid | prepaid
  const [searchTerm, setSearchTerm] = useState("");

  // Selection & confirmation
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [lastSummary, setLastSummary] = useState(null);
  const [hiddenColumns, setHiddenColumns] = useState(() => new Set());
  const isVisible = (key) => !hiddenColumns.has(key);
  const toggleColumn = (key) =>
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subs, bills] = await Promise.all([
        DatabaseService.getAllSubscribers(1), // active accounts
        DatabaseService.getAllBills(),
      ]);
      setSubscribers(subs || []);
      setAllBills(bills || []);
    } catch (err) {
      console.error("BulkBillingPanel: Error loading data:", err);
      onError && onError("Failed to load subscribers for bulk billing");
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Set of account_ids that already have a non-cancelled bill in the selected billDate's YYYY-MM
  const billedMonthPrefix = useMemo(
    () => (billDate ? String(billDate).slice(0, 7) : ""),
    [billDate]
  );

  const alreadyBilledSet = useMemo(() => {
    const set = new Set();
    if (!billedMonthPrefix) return set;
    for (const bill of allBills) {
      if (
        bill.bill_date &&
        String(bill.bill_date).slice(0, 7) === billedMonthPrefix
      ) {
        set.add(bill.account_id);
      }
    }
    return set;
  }, [allBills, billedMonthPrefix]);

  // Distinct Areas & cascading Streets
  const areas = useMemo(() => {
    const set = new Set();
    for (const s of subscribers) {
      if (s.area) set.add(s.area);
    }
    return Array.from(set).sort();
  }, [subscribers]);

  const streets = useMemo(() => {
    const set = new Set();
    for (const s of subscribers) {
      if (areaFilter && s.area !== areaFilter) continue;
      if (s.street) set.add(s.street);
    }
    return Array.from(set).sort();
  }, [subscribers, areaFilter]);

  // Reset street filter if it no longer belongs to the selected area
  useEffect(() => {
    if (streetFilter && !streets.includes(streetFilter)) {
      setStreetFilter("");
    }
  }, [areaFilter, streets, streetFilter]);

  // Filtered subscriber list with eligibility info
  const filteredSubscribers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return subscribers
      .filter((s) => {
        if (connectionFilter === "connected" && s.connection_state !== 1)
          return false;
        if (connectionFilter === "disconnected" && s.connection_state !== 0)
          return false;
        const subType = s.billing_type || "postpaid";
        if (billingTypeFilter !== "all" && subType !== billingTypeFilter)
          return false;
        if (areaFilter && s.area !== areaFilter) return false;
        if (streetFilter && s.street !== streetFilter) return false;
        if (q) {
          const code = (
            s.code || `${s.street_id}-${s.connection_id}`
          ).toLowerCase();
          const name = (s.subscriber_name || "").toLowerCase();
          if (!code.includes(q) && !name.includes(q)) return false;
        }
        return true;
      })
      .map((s) => {
        const subAmt = roundCurrency(Number(s.subscription_amount || 0));
        const prevBal = roundCurrency(Number(s.opening_balance || 0));
        const isAlreadyBilled = alreadyBilledSet.has(s.account_id);
        const isZeroPlan = subAmt <= 0;
        const eligible = !isZeroPlan && !(skipAlreadyBilled && isAlreadyBilled);
        const creditApplied =
          prevBal < 0 ? roundCurrency(Math.min(subAmt, Math.abs(prevBal))) : 0;
        const netDue = roundCurrency(subAmt - creditApplied);

        return {
          ...s,
          code: s.code || `${s.street_id}-${s.connection_id}`,
          subAmt,
          prevBal,
          isAlreadyBilled,
          isZeroPlan,
          eligible,
          creditApplied,
          netDue,
        };
      });
  }, [
    subscribers,
    connectionFilter,
    billingTypeFilter,
    areaFilter,
    streetFilter,
    searchTerm,
    alreadyBilledSet,
    skipAlreadyBilled,
  ]);

  const eligibleVisible = useMemo(
    () => filteredSubscribers.filter((s) => s.eligible),
    [filteredSubscribers]
  );

  // Clean up selectedIds when eligibility/filters change
  const selectedEligibleList = useMemo(
    () => filteredSubscribers.filter((s) => s.eligible && selectedIds.has(s.account_id)),
    [filteredSubscribers, selectedIds]
  );

  const allEligibleSelected =
    eligibleVisible.length > 0 &&
    selectedEligibleList.length === eligibleVisible.length;

  const toggleSelectAll = () => {
    if (allEligibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleVisible.map((s) => s.account_id)));
    }
  };

  const toggleRow = (accountId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(accountId)) next.delete(accountId);
      else next.add(accountId);
      return next;
    });
  };

  // Live financial preview totals for selected subscribers
  const previewTotals = useMemo(() => {
    let totalCharge = 0;
    let totalCredit = 0;
    let autoPaid = 0;
    for (const s of selectedEligibleList) {
      totalCharge = roundCurrency(totalCharge + s.subAmt);
      totalCredit = roundCurrency(totalCredit + s.creditApplied);
      if (s.creditApplied >= s.subAmt - 0.005) autoPaid++;
    }
    return {
      count: selectedEligibleList.length,
      totalCharge,
      totalCredit,
      netCollectible: roundCurrency(totalCharge - totalCredit),
      autoPaid,
    };
  }, [selectedEligibleList]);

  const handleConfirmGenerate = async () => {
    if (selectedEligibleList.length === 0) return;
    setShowConfirmModal(false);
    setProcessing(true);
    setLastSummary(null);

    try {
      const result = await DatabaseService.generateBulkBills({
        account_ids: selectedEligibleList.map((s) => s.account_id),
        bill_date: billDate,
        due_date: dueDate,
        skip_already_billed_month: skipAlreadyBilled,
      });

      if (result && result.success) {
        const summary = result.data || {};
        setLastSummary(summary);
        setSelectedIds(new Set());
        await loadData();
        onSuccess &&
          onSuccess(
            `Bulk billing complete: ${summary.generatedCount || 0} bills generated (${formatCurrency(
              summary.totalBilledAmount || 0
            )})`
          );
      } else {
        onError && onError(result?.error || "Bulk bill generation failed");
      }
    } catch (err) {
      console.error("BulkBillingPanel: Error generating bulk bills:", err);
      onError && onError("Failed to generate bulk bills: " + err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Controls & Filters Panel */}
      <div className="ads-panel flex-shrink-0">
        <div className="ads-panel-header flex-wrap">
          <div>
            <h2 className="ads-panel-title">Bulk Bill Configuration</h2>
            <p className="ads-panel-subtitle">
              Filter active subscribers, choose billing dates, and generate monthly invoices in one atomic batch
            </p>
          </div>
          <label
            data-tooltip="Prevents accidental double-billing by skipping subscribers who already have a bill in this month"
            className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none"
          >
            <input
              type="checkbox"
              checked={skipAlreadyBilled}
              onChange={(e) => setSkipAlreadyBilled(e.target.checked)}
              className="rounded"
            />
            <span style={{ color: "var(--ds-text)" }}>
              Skip already billed in {billedMonthPrefix || "selected month"}
            </span>
          </label>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          <div>
            <label className="ads-label">Bill Date *</label>
            <input
              type="date"
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              className="ads-input"
              required
            />
          </div>

          <div>
            <label className="ads-label">Postpaid Due Date *</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="ads-input"
              required
            />
          </div>

          <div>
            <label className="ads-label">Billing Type</label>
            <select
              value={billingTypeFilter}
              onChange={(e) => setBillingTypeFilter(e.target.value)}
              className="ads-input"
            >
              <option value="all">All Types</option>
              <option value="postpaid">Postpaid Only</option>
              <option value="prepaid">Prepaid Only</option>
            </select>
          </div>

          <div>
            <label className="ads-label">Area</label>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="ads-input"
            >
              <option value="">All Areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ads-label">Street</label>
            <select
              value={streetFilter}
              onChange={(e) => setStreetFilter(e.target.value)}
              className="ads-input"
            >
              <option value="">All Streets</option>
              {streets.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ads-label">Connection</label>
            <select
              value={connectionFilter}
              onChange={(e) => setConnectionFilter(e.target.value)}
              className="ads-input"
            >
              <option value="connected">Connected Only</option>
              <option value="all_active">All Active Accounts</option>
              <option value="disconnected">Disconnected Only</option>
            </select>
          </div>

          <div>
            <label className="ads-label">Search</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Code or name..."
              className="ads-input"
            />
          </div>
        </div>
      </div>

      {/* Completion Result Summary */}
      {lastSummary && (
        <div className="ads-section-message ads-section-message-success flex-shrink-0 justify-between flex-wrap gap-3">
          <div className="space-y-0.5">
            <div className="font-semibold text-sm" style={{ color: "var(--ds-text-accent-green)" }}>
              Bulk Billing Completed for {lastSummary.billDate}
            </div>
            <div className="text-xs ads-tabular" style={{ color: "var(--ds-text)" }}>
              <strong>{lastSummary.generatedCount}</strong> bills generated ·{" "}
              Total Billed: <strong>{formatCurrency(lastSummary.totalBilledAmount)}</strong> ·{" "}
              Credit Auto-Applied: <strong>{formatCurrency(lastSummary.totalCreditApplied)}</strong>
              {lastSummary.autoPaidCount > 0 && (
                <> · <strong>{lastSummary.autoPaidCount}</strong> auto-paid via credit</>
              )}
              {lastSummary.skippedCount > 0 && (
                <> · <strong>{lastSummary.skippedCount}</strong> skipped</>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastSummary(null)}
            className="ads-btn ads-btn-subtle text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Subscriber Selection Table Panel */}
      <div className="ads-panel flex-1 min-h-0">
        <div className="ads-panel-header flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="ads-panel-title">Subscribers Preview</h3>
            <span className="ads-lozenge ads-lozenge-info ads-tabular">
              {eligibleVisible.length} Eligible
            </span>
            <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
              {filteredSubscribers.length} Shown
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <ColumnVisibilityDropdown
              columns={BULK_COLUMNS}
              hiddenKeys={hiddenColumns}
              onToggle={toggleColumn}
              onShowAll={() => setHiddenColumns(new Set())}
            />
            <button
              type="button"
              data-tooltip="Toggle selection for all eligible subscribers shown in the table"
              onClick={toggleSelectAll}
              disabled={eligibleVisible.length === 0 || processing}
              className="ads-btn ads-btn-default text-xs"
            >
              {allEligibleSelected
                ? "Deselect All"
                : `Select All Eligible (${eligibleVisible.length})`}
            </button>
            <button
              type="button"
              data-tooltip="Review totals and generate bills for all selected subscribers in one atomic transaction"
              onClick={() => setShowConfirmModal(true)}
              disabled={previewTotals.count === 0 || processing || !billDate || !dueDate}
              className="ads-btn ads-btn-primary text-xs"
            >
              {processing
                ? "Generating..."
                : `Generate ${previewTotals.count} ${
                    previewTotals.count === 1 ? "Bill" : "Bills"
                  }`}
            </button>
          </div>
        </div>

        {/* Live Selection Summary Strip */}
        <div
          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs flex-shrink-0"
          style={{
            backgroundColor: "var(--ds-surface-sunken)",
            borderBottom: "1px solid var(--ds-border)",
          }}
        >
          <div className="flex items-center gap-5 flex-wrap ads-tabular">
            <span>
              Selected: <strong>{previewTotals.count}</strong>
            </span>
            <span>
              Total Cycle Charge:{" "}
              <strong style={{ color: "var(--ds-text-brand)" }}>
                {formatCurrency(previewTotals.totalCharge)}
              </strong>
            </span>
            <span>
              Credit Auto-Applied:{" "}
              <strong style={{ color: "var(--ds-text-accent-green)" }}>
                {formatCurrency(previewTotals.totalCredit)}
              </strong>
            </span>
            <span>
              Net Collectible:{" "}
              <strong>{formatCurrency(previewTotals.netCollectible)}</strong>
            </span>
          </div>
          {previewTotals.autoPaid > 0 && (
            <span className="ads-lozenge ads-lozenge-success ads-tabular">
              {previewTotals.autoPaid} will auto-settle via credit
            </span>
          )}
        </div>

        {/* Table Body */}
        <div className="overflow-auto flex-1">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-9 rounded"
                  style={{ backgroundColor: "var(--ds-background-neutral)" }}
                />
              ))}
            </div>
          ) : filteredSubscribers.length === 0 ? (
            <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
              <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                No subscribers match the selected filters
              </p>
            </div>
          ) : (
            <table className="ads-table">
              <thead>
                <tr>
                  <th className="w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allEligibleSelected}
                      onChange={toggleSelectAll}
                      disabled={eligibleVisible.length === 0}
                      aria-label="Select all eligible subscribers"
                    />
                  </th>
                  {isVisible("code") && <th>Code</th>}
                  {isVisible("subscriber") && <th>Subscriber Name</th>}
                  {isVisible("plan_type") && <th>Plan Type</th>}
                  {isVisible("location") && <th>Area &amp; Street</th>}
                  {isVisible("monthly_plan") && <th className="text-right">Monthly Plan</th>}
                  {isVisible("balance") && <th className="text-right">Current Balance</th>}
                  {isVisible("credit") && <th className="text-right">Credit Applied</th>}
                  {isVisible("status") && <th className="text-center">Status</th>}
                </tr>
              </thead>
              <tbody>
                {filteredSubscribers.map((sub) => {
                  const isChecked = sub.eligible && selectedIds.has(sub.account_id);
                  return (
                    <tr
                      key={sub.account_id}
                      style={{
                        opacity: sub.eligible ? 1 : 0.6,
                        backgroundColor: isChecked
                          ? "var(--ds-background-selected)"
                          : undefined,
                      }}
                    >
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!sub.eligible}
                          onChange={() => toggleRow(sub.account_id)}
                        />
                      </td>
                      {isVisible("code") && (
                        <td>
                          <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                            {sub.code}
                          </span>
                        </td>
                      )}
                      {isVisible("subscriber") && (
                        <td className="font-medium subscriber-name">
                          {sub.subscriber_name}
                        </td>
                      )}
                      {isVisible("plan_type") && (
                        <td>
                          <span
                            className={`ads-lozenge ${
                              sub.billing_type === "prepaid"
                                ? "ads-lozenge-purple"
                                : "ads-lozenge-info"
                            }`}
                          >
                            {sub.billing_type === "prepaid" ? "Prepaid" : "Postpaid"}
                          </span>
                        </td>
                      )}
                      {isVisible("location") && (
                        <td>
                          <div className="text-sm">{sub.area || "—"}</div>
                          {sub.street && (
                            <div
                              className="text-xs"
                              style={{ color: "var(--ds-text-subtlest)" }}
                            >
                              {sub.street}
                            </div>
                          )}
                        </td>
                      )}
                      {isVisible("monthly_plan") && (
                        <td className="text-right font-semibold ads-tabular">
                          {formatCurrency(sub.subAmt)}
                        </td>
                      )}
                      {isVisible("balance") && (
                        <td
                          className="text-right font-medium ads-tabular"
                          style={{
                            color:
                              sub.prevBal > 0
                                ? "var(--ds-text-accent-red)"
                                : "var(--ds-text-accent-green)",
                          }}
                        >
                          {formatCurrency(sub.prevBal)}
                        </td>
                      )}
                      {isVisible("credit") && (
                        <td
                          className="text-right ads-tabular"
                          style={{ color: "var(--ds-text-accent-green)" }}
                        >
                          {sub.creditApplied > 0
                            ? `-${formatCurrency(sub.creditApplied)}`
                            : "—"}
                        </td>
                      )}
                      {isVisible("status") && (
                        <td className="text-center">
                          {sub.isZeroPlan ? (
                            <span className="ads-lozenge ads-lozenge-neutral">
                              Zero Plan
                            </span>
                          ) : sub.isAlreadyBilled ? (
                            <span className="ads-lozenge ads-lozenge-success">
                              Billed ({billedMonthPrefix})
                            </span>
                          ) : (
                            <span className="ads-lozenge ads-lozenge-info">
                              Ready
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Confirmation Dialog (ADS Modal) */}
      {showConfirmModal && (
        <div className="ads-modal-blanket">
          <div className="ads-modal" style={{ maxWidth: "460px" }}>
            <div className="ads-modal-header">
              <h3 className="text-base font-semibold">Confirm Bulk Bill Generation</h3>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="ads-btn ads-btn-subtle px-2 py-0.5 text-lg"
              >
                ×
              </button>
            </div>
            <div className="ads-modal-body space-y-4">
              <p className="text-sm" style={{ color: "var(--ds-text-subtle)" }}>
                You are about to generate monthly bills for{" "}
                <strong style={{ color: "var(--ds-text)" }}>
                  {previewTotals.count} subscribers
                </strong>{" "}
                in a single atomic batch.
              </p>

              <div
                className="p-3.5 rounded space-y-1.5 text-sm ads-tabular"
                style={{
                  backgroundColor: "var(--ds-surface-sunken)",
                  border: "1px solid var(--ds-border)",
                }}
              >
                <div className="flex justify-between">
                  <span style={{ color: "var(--ds-text-subtle)" }}>Bill Date</span>
                  <strong>{billDate}</strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--ds-text-subtle)" }}>Due Date</span>
                  <strong>{dueDate}</strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--ds-text-subtle)" }}>Total Cycle Charge</span>
                  <strong style={{ color: "var(--ds-text-brand)" }}>
                    {formatCurrency(previewTotals.totalCharge)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "var(--ds-text-subtle)" }}>Credit Auto-Applied</span>
                  <strong style={{ color: "var(--ds-text-accent-green)" }}>
                    {formatCurrency(previewTotals.totalCredit)}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="ads-btn ads-btn-default"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGenerate}
                  className="ads-btn ads-btn-primary"
                >
                  Confirm &amp; Generate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BulkBillingPanel;
