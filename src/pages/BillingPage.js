import React, { useState, useEffect, useCallback } from "react";
import { DatabaseService } from "../services/databaseService";
import BillingForm from "../components/forms/BillingForm";
import BulkBillingPanel from "../components/forms/BulkBillingPanel";
import BillingHistoryTable from "../components/tables/BillingHistoryTable";
import { BillingEmblem } from "../components/common/PageArtwork";
import { parseLocalDate } from "../utils/dateUtils";

const BillingPage = () => {
  const [activeMode, setActiveMode] = useState("single"); // "single" | "bulk"
  const [subscriberCode, setSubscriberCode] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    paid: 0,
    pending: 0,
    overdue: 0,
  });

  // Load bill statistics (single-pass aggregation)
  useEffect(() => {
    let isMounted = true;
    const loadBillStats = async () => {
      try {
        const allBills = await DatabaseService.getAllBills();
        if (!isMounted) return;
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let paid = 0;
        let pending = 0;
        let overdue = 0;
        for (const bill of allBills) {
          const totalDue = Number(bill.total_due || 0);
          const paidAmt = Number(bill.paid_amount || 0);
          const isPaid = bill.status === "paid" || paidAmt >= totalDue - 0.005;
          if (isPaid) {
            paid++;
          } else {
            const dueDate = parseLocalDate(bill.due_date);
            if (dueDate && dueDate < today) {
              overdue++;
            } else {
              pending++;
            }
          }
        }
        setStats({ total: allBills.length, paid, pending, overdue });
      } catch (err) {
        console.error("Error loading bill stats:", err);
      }
    };
    loadBillStats();
    return () => {
      isMounted = false;
    };
  }, [refreshTrigger]);

  // Cleanly auto-clear success banner
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 5000);
    return () => clearTimeout(timer);
  }, [success]);

  const handleBillSuccess = useCallback((message, shouldRefresh = true) => {
    setSuccess(message);
    setError(null);
    if (shouldRefresh) {
      setRefreshTrigger((prev) => prev + 1);
    }
  }, []);

  const handleBillError = useCallback((message) => {
    setError(message);
    setSuccess(null);
  }, []);

  const handleSubscriberSelect = useCallback((code) => {
    setSubscriberCode(code);
  }, []);

  return (
    <div className="ads-page" style={{ backgroundColor: "var(--ds-surface)" }}>
      {/* Modern Colorful ADS Header */}
      <header
        className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 flex-shrink-0"
        style={{
          background: "var(--ads-rovo-gradient)",
          borderBottom: "1px solid var(--ds-border)",
        }}
      >
        <div className="flex items-center gap-3.5">
          <BillingEmblem size={44} />
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--ds-text)" }}>
              Billing Management
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtle)" }}>
              Generate monthly invoices and review subscriber billing history
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Mode Switcher: Single Invoice vs Bulk Billing */}
          <div
            className="inline-flex items-center p-1 rounded-full"
            style={{
              backgroundColor: "var(--ds-surface)",
              border: "1px solid var(--ds-border)",
            }}
          >
            {[
              { id: "single", label: "Single Invoice", tooltip: "Search one subscriber and generate a single invoice" },
              { id: "bulk", label: "Bulk Billing", tooltip: "Filter multiple subscribers and generate monthly bills in one batch" },
            ].map((tab) => {
              const active = activeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tooltip={tab.tooltip}
                  onClick={() => setActiveMode(tab.id)}
                  className="px-3.5 py-1 rounded-full text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: active
                      ? "var(--ds-background-brand-bold)"
                      : "transparent",
                    color: active
                      ? "var(--ds-text-inverse)"
                      : "var(--ds-text-subtle)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {[
              { label: "Total", value: stats.total, dot: "var(--ads-blue)", tooltip: "Total active (non-cancelled) bills" },
              { label: "Paid", value: stats.paid, dot: "var(--ads-lime)", tooltip: "Bills settled in full" },
              { label: "Pending", value: stats.pending, dot: "var(--ads-amber)", tooltip: "Unpaid or partially paid bills not yet past due" },
              { label: "Overdue", value: stats.overdue, dot: "var(--ads-coral)", tooltip: "Unpaid bills past their due date" },
            ].map((stat) => (
              <div
                key={stat.label}
                data-tooltip={stat.tooltip}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ads-tabular"
                style={{ backgroundColor: "var(--ds-surface)", border: "1px solid var(--ds-border)" }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stat.dot }} />
                <span>{stat.value} {stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Status Banners */}
      {success && (
        <div className="mx-6 mt-4 ads-banner ads-banner-success flex-shrink-0">
          <svg className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="mx-6 mt-4 ads-banner ads-banner-danger flex-shrink-0">
          <svg className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1 overflow-y-auto xl:overflow-hidden p-4 sm:p-5 lg:p-6">
        {activeMode === "bulk" ? (
          <BulkBillingPanel
            onSuccess={handleBillSuccess}
            onError={handleBillError}
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 xl:h-full">
            <section className="ads-panel xl:col-span-5">
              <div className="ads-panel-header">
                <div>
                  <h2 className="ads-panel-title">Generate Bill</h2>
                  <p className="ads-panel-subtitle">Search subscriber code and issue invoice</p>
                </div>
                <span className="ads-lozenge ads-lozenge-info">Invoice</span>
              </div>
              <div className="p-5 overflow-y-auto flex-1">
                <BillingForm
                  subscriberCode={subscriberCode}
                  onSuccess={handleBillSuccess}
                  onError={handleBillError}
                  onSubscriberSelect={handleSubscriberSelect}
                />
              </div>
            </section>

            <section className="ads-panel xl:col-span-7 min-h-[420px] xl:min-h-0">
              <div className="ads-panel-header">
                <div>
                  <h2 className="ads-panel-title">Bill History</h2>
                  <p className="ads-panel-subtitle">
                    {subscriberCode ? `Showing invoices for code ${subscriberCode}` : "Search a subscriber to inspect invoices"}
                  </p>
                </div>
                {subscriberCode && (
                  <span className="ads-lozenge ads-lozenge-neutral ads-tabular">#{subscriberCode}</span>
                )}
              </div>
              <div className="p-5 overflow-y-auto flex-1">
                <BillingHistoryTable
                  subscriberCode={subscriberCode}
                  onError={handleBillError}
                  refreshTrigger={refreshTrigger}
                />
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default BillingPage;
