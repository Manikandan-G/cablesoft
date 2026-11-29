import React, { useState, useMemo } from "react";
import ColumnVisibilityDropdown from "../../components/common/ColumnVisibilityDropdown";

const BILLING_REPORT_COLUMNS = [
  { key: "bill_id", label: "Bill ID" },
  { key: "subscriber", label: "Subscriber" },
  { key: "code", label: "Code" },
  { key: "location", label: "Area & Street" },
  { key: "amount", label: "Amount" },
  { key: "status", label: "Status" },
  { key: "date", label: "Bill Date" },
];

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

const getStatusLozenge = (status) => {
  switch ((status || "").toLowerCase()) {
    case "paid":
      return "ads-lozenge-success";
    case "pending":
      return "ads-lozenge-warning";
    case "overdue":
      return "ads-lozenge-danger";
    default:
      return "ads-lozenge-neutral";
  }
};

const BillingReports = ({
  filters,
  loading,
  data,
  formatDate,
  hiddenColumns = new Set(),
  onToggleColumn,
  onShowAllColumns,
}) => {
  const [statusFilter, setStatusFilter] = useState("all");
  const isVisible = (key) => !(hiddenColumns && hiddenColumns.has(key));

  const billData = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary || {};

  const filteredBillData = useMemo(() => {
    if (statusFilter === "all") return billData;
    return billData.filter(
      (bill) => (bill.bill_status || "").toLowerCase() === statusFilter
    );
  }, [billData, statusFilter]);

  const kpis = [
    { label: "Total Bills", value: (summary.total_bills || 0).toLocaleString("en-IN"), dot: "var(--ads-blue)" },
    { label: "Total Amount", value: formatCurrency(summary.total_amount), dot: "var(--ads-purple)" },
    { label: "Collected", value: formatCurrency(summary.paid_amount), dot: "var(--ads-lime)" },
    { label: "Outstanding", value: formatCurrency(summary.outstanding_amount), dot: "var(--ads-coral)" },
  ];

  const filterTabs = [
    { id: "all", label: `All (${summary.total_bills || 0})` },
    { id: "paid", label: `Paid (${summary.paid_bills || 0})` },
    { id: "pending", label: `Pending (${summary.pending_bills || 0})` },
    { id: "overdue", label: `Overdue (${summary.overdue_bills || 0})` },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl"
            style={{ backgroundColor: "var(--ds-surface-raised)", border: "1px solid var(--ds-border)" }}
          >
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: kpi.dot }} />
              <span className="text-xs font-semibold" style={{ color: "var(--ds-text-subtle)" }}>
                {kpi.label}
              </span>
            </div>
            <div className="text-2xl font-bold ads-tabular mt-2.5" style={{ color: "var(--ds-text)" }}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Bills Table Panel */}
      <div className="ads-panel">
        <div className="ads-panel-header flex-wrap">
          <div>
            <h3 className="ads-panel-title">Bills Generated Report</h3>
            <p className="ads-panel-subtitle">
              Showing {filteredBillData.length} bills
              {filters.fromDate && filters.toDate
                ? ` from ${formatDate(filters.fromDate)} to ${formatDate(filters.toDate)}`
                : ""}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onToggleColumn && (
              <ColumnVisibilityDropdown
                columns={BILLING_REPORT_COLUMNS}
                hiddenKeys={hiddenColumns}
                onToggle={onToggleColumn}
                onShowAll={onShowAllColumns}
              />
            )}
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className="ads-pill-btn ads-tabular"
                  style={{
                    padding: "5px 12px",
                    fontSize: "12px",
                    backgroundColor: active ? "var(--ds-background-brand-bold)" : "transparent",
                    color: active ? "var(--ds-text-inverse)" : "var(--ds-text-subtle)",
                    borderColor: active ? "var(--ds-background-brand-bold)" : "var(--ds-border)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
              ))}
            </div>
          ) : filteredBillData.length === 0 ? (
            <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
              <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                No bills found for the selected criteria
              </p>
              <p className="text-xs mt-1">Try adjusting your filters or date range</p>
            </div>
          ) : (
            <table className="ads-table">
              <thead>
                <tr>
                  {isVisible("bill_id") && <th>Bill ID</th>}
                  {isVisible("subscriber") && <th>Subscriber</th>}
                  {isVisible("code") && <th>Code</th>}
                  {isVisible("location") && <th>Area &amp; Street</th>}
                  {isVisible("amount") && <th className="text-right">Amount</th>}
                  {isVisible("status") && <th className="text-center">Status</th>}
                  {isVisible("date") && <th className="text-right">Bill Date</th>}
                </tr>
              </thead>
              <tbody>
                {filteredBillData.map((bill, index) => (
                  <tr key={bill.bill_id || index}>
                    {isVisible("bill_id") && (
                      <td className="font-semibold ads-tabular">#{bill.bill_id}</td>
                    )}
                    {isVisible("subscriber") && (
                      <td className="font-medium subscriber-name">
                        {bill.subscriber_name || "Unknown"}
                      </td>
                    )}
                    {isVisible("code") && (
                      <td>
                        <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                          {bill.subscriber_code}
                        </span>
                      </td>
                    )}
                    {isVisible("location") && (
                      <td>
                        <div className="text-sm">{bill.area || "N/A"}</div>
                        {bill.street && (
                          <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                            {bill.street}
                          </div>
                        )}
                      </td>
                    )}
                    {isVisible("amount") && (
                      <td className="text-right ads-tabular">
                        <div className="font-semibold">{formatCurrency(bill.total_due)}</div>
                        {parseFloat(bill.paid_amount) > 0 && (
                          <div className="text-xs" style={{ color: "var(--ds-text-accent-green)" }}>
                            Paid: {formatCurrency(bill.paid_amount)}
                          </div>
                        )}
                      </td>
                    )}
                    {isVisible("status") && (
                      <td className="text-center">
                        <span className={`ads-lozenge ${getStatusLozenge(bill.bill_status)}`}>
                          {bill.bill_status}
                        </span>
                      </td>
                    )}
                    {isVisible("date") && (
                      <td className="text-right ads-tabular">
                        <div>{formatDate(bill.bill_date)}</div>
                        {bill.due_date && (
                          <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                            Due: {formatDate(bill.due_date)}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default BillingReports;
