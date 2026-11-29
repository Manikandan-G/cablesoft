import React, { useState, useMemo } from "react";
import ColumnVisibilityDropdown from "../../components/common/ColumnVisibilityDropdown";

const PAYMENT_REPORT_COLUMNS = [
  { key: "payment_id", label: "Receipt #" },
  { key: "subscriber", label: "Subscriber" },
  { key: "code", label: "Code" },
  { key: "location", label: "Area & Street" },
  { key: "amount", label: "Amount" },
  { key: "method", label: "Method" },
  { key: "date", label: "Date" },
];

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

const getMethodLozenge = (method) => {
  switch ((method || "").toLowerCase()) {
    case "cash":
      return "ads-lozenge-success";
    case "upi":
    case "bank_transfer":
      return "ads-lozenge-info";
    case "online":
    case "cheque":
      return "ads-lozenge-purple";
    case "card":
      return "ads-lozenge-warning";
    default:
      return "ads-lozenge-neutral";
  }
};

const PaymentReports = ({
  filters,
  loading,
  data,
  formatDate,
  hiddenColumns = new Set(),
  onToggleColumn,
  onShowAllColumns,
}) => {
  const paymentData = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary || {};
  const dailyCollections = data?.dailyCollections || [];
  const methodStats = data?.methodStats || [];
  const isVisible = (key) => !(hiddenColumns && hiddenColumns.has(key));

  const [methodFilter, setMethodFilter] = useState("all");
  const [viewType, setViewType] = useState("payments");

  const filteredPaymentData = useMemo(() => {
    if (methodFilter === "all") return paymentData;
    return paymentData.filter((payment) => payment.payment_method === methodFilter);
  }, [paymentData, methodFilter]);

  const kpis = [
    { label: "Total Payments", value: (summary.total_payments || 0).toLocaleString("en-IN"), dot: "var(--ads-blue)" },
    { label: "Total Collected", value: formatCurrency(summary.total_amount), dot: "var(--ads-lime)" },
    { label: "Average Payment", value: formatCurrency(summary.average_payment), dot: "var(--ads-amber)" },
    { label: "Cash Collected", value: formatCurrency(summary.cash_amount), dot: "var(--ads-purple)" },
  ];

  const viewTabs = [
    { id: "payments", label: "All Payments", tooltip: "View individual payment receipts in the selected date range" },
    { id: "daily", label: "Daily Collections", tooltip: "View day-by-day payment totals grouped by method" },
    { id: "methods", label: "Payment Methods", tooltip: "Compare revenue share and transaction counts across payment methods" },
  ];

  const methodTabs = [
    { id: "all", label: "All" },
    { id: "cash", label: "Cash" },
    { id: "upi", label: "UPI" },
    { id: "bank_transfer", label: "Bank Transfer" },
    { id: "online", label: "Online" },
    { id: "card", label: "Card" },
    { id: "cheque", label: "Cheque" },
    { id: "other", label: "Other" },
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

      {/* Main Panel with View Switcher */}
      <div className="ads-panel">
        <div className="ads-panel-header flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            {viewTabs.map((tab) => {
              const active = viewType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tooltip={tab.tooltip}
                  onClick={() => setViewType(tab.id)}
                  className="ads-pill-btn"
                  style={{
                    padding: "5px 14px",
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

          {viewType === "payments" && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {onToggleColumn && (
                <ColumnVisibilityDropdown
                  columns={PAYMENT_REPORT_COLUMNS}
                  hiddenKeys={hiddenColumns}
                  onToggle={onToggleColumn}
                  onShowAll={onShowAllColumns}
                />
              )}
              {methodTabs.map((m) => {
                const active = methodFilter === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethodFilter(m.id)}
                    className="ads-pill-btn"
                    style={{
                      padding: "4px 10px",
                      fontSize: "11px",
                      backgroundColor: active ? "var(--ds-background-selected)" : "transparent",
                      color: active ? "var(--ds-text-selected)" : "var(--ds-text-subtle)",
                      borderColor: active ? "var(--ds-border-accent-blue)" : "var(--ds-border)",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
              ))}
            </div>
          ) : viewType === "payments" ? (
            filteredPaymentData.length === 0 ? (
              <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
                <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                  No payments found for the selected criteria
                </p>
              </div>
            ) : (
              <table className="ads-table">
                <thead>
                  <tr>
                    {isVisible("payment_id") && <th>Receipt #</th>}
                    {isVisible("subscriber") && <th>Subscriber</th>}
                    {isVisible("code") && <th>Code</th>}
                    {isVisible("location") && <th>Area &amp; Street</th>}
                    {isVisible("amount") && <th className="text-right">Amount</th>}
                    {isVisible("method") && <th className="text-center">Method</th>}
                    {isVisible("date") && <th className="text-right">Date</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredPaymentData.map((p, idx) => (
                    <tr key={p.payment_id || idx}>
                      {isVisible("payment_id") && (
                        <td className="font-semibold ads-tabular">#{p.payment_id}</td>
                      )}
                      {isVisible("subscriber") && (
                        <td className="font-medium subscriber-name">
                          {p.subscriber_name || "Unknown"}
                        </td>
                      )}
                      {isVisible("code") && (
                        <td>
                          <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                            {p.subscriber_code}
                          </span>
                        </td>
                      )}
                      {isVisible("location") && (
                        <td>
                          <div className="text-sm">{p.area || "N/A"}</div>
                          {p.street && (
                            <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                              {p.street}
                            </div>
                          )}
                        </td>
                      )}
                      {isVisible("amount") && (
                        <td className="text-right font-semibold ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                          {formatCurrency(p.amount)}
                        </td>
                      )}
                      {isVisible("method") && (
                        <td className="text-center">
                          <span className={`ads-lozenge ${getMethodLozenge(p.payment_method)}`}>
                            {p.payment_method || "cash"}
                          </span>
                        </td>
                      )}
                      {isVisible("date") && (
                        <td className="text-right ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                          {formatDate(p.payment_date)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : viewType === "daily" ? (
            dailyCollections.length === 0 ? (
              <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
                <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                  No daily collection records for this period
                </p>
              </div>
            ) : (
              <table className="ads-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-right">Payments</th>
                    <th className="text-right">Cash</th>
                    <th className="text-right">UPI</th>
                    <th className="text-right">Online</th>
                    <th className="text-right">Cheque</th>
                    <th className="text-right">Other</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyCollections.map((day, idx) => (
                    <tr key={day.payment_date || idx}>
                      <td className="font-semibold ads-tabular">{formatDate(day.payment_date)}</td>
                      <td className="text-right ads-tabular">{day.total_payments || 0}</td>
                      <td className="text-right ads-tabular">{formatCurrency(day.cash_amount)}</td>
                      <td className="text-right ads-tabular">{formatCurrency(day.upi_amount)}</td>
                      <td className="text-right ads-tabular">{formatCurrency(day.online_amount)}</td>
                      <td className="text-right ads-tabular">{formatCurrency(day.cheque_amount)}</td>
                      <td className="text-right ads-tabular">{formatCurrency(day.other_amount)}</td>
                      <td className="text-right font-bold ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                        {formatCurrency(day.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : methodStats.length === 0 ? (
            <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
              <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                No payment method statistics for this period
              </p>
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {methodStats.map((stat, idx) => (
                <div
                  key={stat.payment_method || idx}
                  className="p-4 rounded-xl space-y-2.5"
                  style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}
                >
                  <div className="flex items-center justify-between">
                    <span className={`ads-lozenge ${getMethodLozenge(stat.payment_method)}`}>
                      {(stat.payment_method || "cash").replace("_", " ")}
                    </span>
                    <span className="text-xs font-semibold ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                      {stat.count} payments ({stat.amount_percentage ?? stat.percentage}% of revenue)
                    </span>
                  </div>
                  <div className="text-xl font-bold ads-tabular">{formatCurrency(stat.total_amount)}</div>
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--ds-background-neutral)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, stat.amount_percentage ?? stat.percentage ?? 0)}%`,
                        backgroundColor: "var(--ads-blue)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentReports;
