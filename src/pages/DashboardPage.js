import React, { useState, useEffect, useCallback } from "react";
import DatabaseService from "../services/databaseService";
import { getLocalDateString } from "../utils/dateUtils";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

/* Vibrant geometric illustrations inspired by Atlassian Design System 2025/26 */
const SubscribersArtwork = () => (
  <svg width="76" height="64" viewBox="0 0 76 64" fill="none" aria-hidden="true">
    <path d="M18 36C18 24.954 26.954 16 38 16C49.046 16 58 24.954 58 36H18Z" fill="var(--ads-lime)" />
    <path d="M38 22L52 54L38 46L24 54L38 22Z" fill="var(--ads-blue)" />
    <circle cx="38" cy="14" r="5" fill="var(--ads-blue)" />
    <circle cx="18" cy="36" r="5" fill="var(--ads-amber)" />
    <circle cx="58" cy="36" r="5" fill="var(--ads-amber)" />
    <circle cx="38" cy="14" r="2" fill="var(--ds-surface)" />
    <circle cx="18" cy="36" r="2" fill="var(--ds-surface)" />
    <circle cx="58" cy="36" r="2" fill="var(--ds-surface)" />
  </svg>
);

const BillingArtwork = () => (
  <svg width="76" height="64" viewBox="0 0 76 64" fill="none" aria-hidden="true">
    <circle cx="20" cy="15" r="5" fill="var(--ads-lime)" />
    <rect x="29" y="10" width="22" height="10" rx="5" fill="var(--ads-amber)" />
    <circle cx="57" cy="15" r="5" fill="var(--ads-blue)" />

    <circle cx="20" cy="32" r="5" fill="var(--ads-blue)" />
    <rect x="29" y="27" width="32" height="10" rx="5" fill="var(--ads-purple)" />
    <circle cx="56" cy="32" r="4" fill="var(--ads-lime)" />

    <rect x="15" y="44" width="46" height="10" rx="5" fill="var(--ads-amber)" />
    <circle cx="20" cy="49" r="4" fill="var(--ads-purple)" />
  </svg>
);

const PaymentsArtwork = () => (
  <svg width="76" height="64" viewBox="0 0 76 64" fill="none" aria-hidden="true">
    <rect x="14" y="12" width="44" height="32" rx="4" fill="var(--ads-amber)" />
    <rect x="20" y="18" width="8" height="16" rx="4" fill="#FFFFFF" />
    <rect x="32" y="19" width="18" height="3.5" rx="1.75" fill="#FFFFFF" />
    <rect x="32" y="26" width="14" height="3.5" rx="1.75" fill="#FFFFFF" />
    <rect x="32" y="33" width="10" height="3.5" rx="1.75" fill="#FFFFFF" />
    <path d="M44 32L64 42L53 46L49 57L44 32Z" fill="var(--ads-blue)" />
  </svg>
);

const RovoHexMark = () => (
  <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
    <path d="M21 3L36 11.5V28.5L21 37L6 28.5V11.5L21 3Z" stroke="var(--ads-blue)" strokeWidth="4.5" strokeLinejoin="round" />
    <path d="M21 3L36 11.5V20" stroke="var(--ads-amber)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M36 20V28.5L21 37" stroke="var(--ads-purple)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 28.5V11.5L21 3" stroke="var(--ads-lime)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DashboardPage = ({ onNavigate }) => {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    subscribers: { total: 0, active: 0, inactive: 0, suspended: 0 },
    billing: { totalBills: 0, paidBills: 0, unpaidBills: 0, totalAmount: 0, paidAmount: 0 },
    payments: { todayPayments: 0, todayAmount: 0, monthlyAmount: 0, pendingAmount: 0 },
    connections: { totalConnections: 0, activeConnections: 0, recentActivations: 0, recentDeactivations: 0 },
  });

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const now = new Date();
      const today = getLocalDateString(now);
      const monthStart = getLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
      const monthEnd = getLocalDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0));

      const [subscribers, monthlyBills, monthlyPayments, recentConnections] = await Promise.all([
        DatabaseService.getAllSubscribers(),
        DatabaseService.getBillsByDateRange(monthStart, monthEnd),
        DatabaseService.getPaymentsByDateRange(monthStart, monthEnd),
        DatabaseService.getConnectionActivityByDate(today, null, null, 10),
      ]);

      const subscriberStats = { total: 0, active: 0, inactive: 0, suspended: 0 };
      if (subscribers) {
        subscriberStats.total = subscribers.length;
        for (const s of subscribers) {
          if (s.connection_state === 1) subscriberStats.active++;
          else if (s.connection_state === 0) subscriberStats.inactive++;
          if (s.account_state === 0) subscriberStats.suspended++;
        }
      }

      const billingStats = { totalBills: 0, paidBills: 0, unpaidBills: 0, totalAmount: 0, paidAmount: 0 };
      if (monthlyBills) {
        billingStats.totalBills = monthlyBills.length;
        for (const b of monthlyBills) {
          const paid = parseFloat(b.paid_amount || 0);
          const due = parseFloat(b.total_due || 0);
          billingStats.totalAmount += due;
          billingStats.paidAmount += Math.min(paid, due);
          if (paid >= due - 0.005) {
            billingStats.paidBills++;
          } else {
            billingStats.unpaidBills++;
          }
        }
      }

      let todayCount = 0;
      let todayAmount = 0;
      let monthlyAmount = 0;
      if (monthlyPayments) {
        for (const p of monthlyPayments) {
          const amt = parseFloat(p.amount || 0);
          monthlyAmount += amt;
          if (p.payment_date && p.payment_date.startsWith(today)) {
            todayCount++;
            todayAmount += amt;
          }
        }
      }

      let activations = 0;
      let deactivations = 0;
      if (recentConnections) {
        for (const c of recentConnections) {
          if (c.activity_type === "activate") activations++;
          else if (c.activity_type === "deactivate") deactivations++;
        }
      }

      setDashboardData({
        subscribers: subscriberStats,
        billing: billingStats,
        payments: {
          todayPayments: todayCount,
          todayAmount,
          monthlyAmount,
          pendingAmount: Math.max(0, billingStats.totalAmount - billingStats.paidAmount),
        },
        connections: {
          totalConnections: subscriberStats.total,
          activeConnections: subscriberStats.active,
          recentActivations: activations,
          recentDeactivations: deactivations,
        },
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const { subscribers, billing, payments, connections } = dashboardData;
  const collectionRate =
    billing.totalAmount > 0 ? Math.min(100, Math.round((billing.paidAmount / billing.totalAmount) * 100)) : 0;
  const activeRate =
    subscribers.total > 0 ? Math.min(100, Math.round((subscribers.active / subscribers.total) * 100)) : 0;
  const monthLabel = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: "var(--ds-surface)" }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-5 sm:py-8 pb-10 space-y-6 sm:space-y-10">
        {/* Top Greeting & KPI Row */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                className="text-2xl md:text-[28px] font-bold tracking-tight"
                style={{ color: "var(--ds-text)", lineHeight: 1.2 }}
              >
                Overview
              </h1>
              <p className="text-sm mt-1" style={{ color: "var(--ds-text-subtle)" }}>
                Live subscription, billing, and collection pulse for {monthLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={fetchDashboardData}
              disabled={loading}
              className="ads-pill-btn"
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
              <span>Refresh metrics</span>
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="p-5 rounded-xl animate-pulse space-y-3"
                  style={{ border: "1px solid var(--ds-border)", backgroundColor: "var(--ds-surface-raised)" }}
                >
                  <div className="h-3 w-20 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
                  <div className="h-7 w-28 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
                  <div className="h-3 w-32 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: "Subscribers",
                  value: subscribers.total.toLocaleString("en-IN"),
                  dot: "var(--ads-blue)",
                  meta: `${subscribers.active} active · ${subscribers.inactive} inactive`,
                  badge: `${activeRate}% active`,
                  badgeClass: "ads-lozenge-info",
                },
                {
                  label: "Monthly Revenue",
                  value: formatCurrency(payments.monthlyAmount),
                  dot: "var(--ads-lime)",
                  meta: `Today: ${formatCurrency(payments.todayAmount)}`,
                  badge: `${payments.todayPayments} receipts`,
                  badgeClass: "ads-lozenge-success",
                },
                {
                  label: "Bills Generated",
                  value: billing.totalBills.toLocaleString("en-IN"),
                  dot: "var(--ads-purple)",
                  meta: `${billing.paidBills} paid · ${billing.unpaidBills} unpaid`,
                  badge: `${collectionRate}% paid`,
                  badgeClass: "ads-lozenge-purple",
                },
                {
                  label: "Pending Dues",
                  value: formatCurrency(payments.pendingAmount),
                  dot: "var(--ads-amber)",
                  meta: `Billed: ${formatCurrency(billing.totalAmount)}`,
                  badge: "Open balance",
                  badgeClass: "ads-lozenge-warning",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-5 rounded-xl transition-colors"
                  style={{
                    backgroundColor: "var(--ds-surface-raised)",
                    border: "1px solid var(--ds-border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: kpi.dot }}
                      />
                      <span className="text-xs font-semibold" style={{ color: "var(--ds-text-subtle)" }}>
                        {kpi.label}
                      </span>
                    </div>
                    <span className={`ads-lozenge ${kpi.badgeClass} ads-tabular`}>{kpi.badge}</span>
                  </div>
                  <div
                    className="text-2xl font-bold ads-tabular mt-3"
                    style={{ color: "var(--ds-text)" }}
                  >
                    {kpi.value}
                  </div>
                  <div className="text-xs mt-1.5" style={{ color: "var(--ds-text-subtlest)" }}>
                    {kpi.meta}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Craft Cards Section — matching Atlassian Design's "Get started for your craft" */}
        <section className="space-y-4">
          <h2
            className="text-xl md:text-[22px] font-bold tracking-tight"
            style={{ color: "var(--ds-text)" }}
          >
            Jump into your workflow
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onNavigate?.("subscriber", "add")}
              className="ads-craft-card"
            >
              <div className="ads-craft-well">
                <SubscribersArtwork />
              </div>
              <div className="p-5 space-y-1.5">
                <div className="text-[15px] font-semibold" style={{ color: "var(--ds-text)" }}>
                  Subscribers &amp; Connections
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                  Register new cable accounts, update box numbers, and toggle active connections.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.("billing", "")}
              className="ads-craft-card"
            >
              <div className="ads-craft-well">
                <BillingArtwork />
              </div>
              <div className="p-5 space-y-1.5">
                <div className="text-[15px] font-semibold" style={{ color: "var(--ds-text)" }}>
                  Monthly Billing
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                  Generate recurring bills, preview opening balances, and manage invoice history.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.("payments", "")}
              className="ads-craft-card"
            >
              <div className="ads-craft-well">
                <PaymentsArtwork />
              </div>
              <div className="p-5 space-y-1.5">
                <div className="text-[15px] font-semibold" style={{ color: "var(--ds-text)" }}>
                  Payment Collections
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                  Record cash, UPI, or online receipts and track real-time credit balances.
                </p>
              </div>
            </button>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate?.("reports", "billing")}
              className="ads-pill-btn"
            >
              <span>Explore all reports</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>

        {/* Rovo-inspired Featured Monthly Health Banner */}
        <section className="ads-featured-banner">
          <div className="ads-featured-visual space-y-5">
            <div className="flex items-center gap-3">
              <RovoHexMark />
              <div>
                <div
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--ds-text-subtle)" }}
                >
                  {monthLabel}
                </div>
                <div
                  className="text-2xl font-bold tracking-tight"
                  style={{ color: "var(--ds-text)" }}
                >
                  Collection Health
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span style={{ color: "var(--ds-text-subtle)" }}>Monthly Collection Progress</span>
                <span className="ads-tabular" style={{ color: "var(--ds-text)" }}>
                  {collectionRate}%
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{
                  backgroundColor: "var(--ds-background-neutral-hovered)",
                  border: "1px solid var(--ds-border)",
                }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, collectionRate))}%`,
                    background: "linear-gradient(90deg, var(--ads-blue), var(--ads-purple))",
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-1">
              <div>
                <div className="text-xs" style={{ color: "var(--ds-text-subtle)" }}>Billed</div>
                <div className="text-base font-bold ads-tabular">{formatCurrency(billing.totalAmount)}</div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--ds-text-subtle)" }}>Collected</div>
                <div className="text-base font-bold ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                  {formatCurrency(billing.paidAmount)}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--ds-text-subtle)" }}>Pending</div>
                <div className="text-base font-bold ads-tabular" style={{ color: "var(--ds-text-accent-orange)" }}>
                  {formatCurrency(payments.pendingAmount)}
                </div>
              </div>
            </div>
          </div>

          <div className="ads-featured-side space-y-4">
            <div>
              <div className="text-xs font-semibold" style={{ color: "var(--ds-text-subtlest)" }}>
                Featured
              </div>
              <h3 className="text-xl font-bold mt-1" style={{ color: "var(--ds-text)" }}>
                Connection Pulse
              </h3>
              <p className="text-sm mt-1.5 leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                {connections.activeConnections} of {connections.totalConnections} lines are active today, with{" "}
                <strong style={{ color: "var(--ds-text-accent-green)" }}>+{connections.recentActivations}</strong>{" "}
                activations and{" "}
                <strong style={{ color: "var(--ds-text-accent-red)" }}>-{connections.recentDeactivations}</strong>{" "}
                deactivations logged.
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate?.("reports", "connections")}
                className="ads-pill-btn"
              >
                <span>Open activity report</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;
