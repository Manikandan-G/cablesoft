import React, { useState, useEffect } from "react";
import PaymentForm from "../components/forms/PaymentForm";
import PaymentHistoryTable from "../components/tables/PaymentHistoryTable";
import { PaymentsEmblem } from "../components/common/PageArtwork";

const PaymentsPage = () => {
  const [subscriberCode, setSubscriberCode] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handlePaymentSuccess = (message, shouldRefresh = true) => {
    setSuccess(message);
    setError(null);
    if (shouldRefresh) {
      setRefreshTrigger((prev) => prev + 1);
    }
  };

  const handlePaymentError = (message) => {
    setError(message);
    setSuccess(null);
  };

  const handleSubscriberSelect = (code) => {
    setSubscriberCode(code);
  };

  // Clear messages after some time
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 10000);
      return () => clearTimeout(timer);
    }
  }, [error]);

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
          <PaymentsEmblem size={44} />
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--ds-text)" }}>
              Payment Processing
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtle)" }}>
              Record subscriber payments and inspect receipt history
            </p>
          </div>
        </div>

        {subscriberCode && (
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ads-tabular"
            style={{ backgroundColor: "var(--ds-surface)", border: "1px solid var(--ds-border)" }}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ads-blue)" }} />
            <span>Subscriber #{subscriberCode}</span>
          </div>
        )}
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

      {/* Main Split Workspace */}
      <main className="flex-1 overflow-y-auto xl:overflow-hidden p-4 sm:p-5 lg:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 xl:h-full">
          <section className="ads-panel xl:col-span-5">
            <div className="ads-panel-header">
              <div>
                <h2 className="ads-panel-title">Record Payment</h2>
                <p className="ads-panel-subtitle">Search subscriber and apply payment</p>
              </div>
              <span className="ads-lozenge ads-lozenge-success">Receipt</span>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <PaymentForm
                subscriberCode={subscriberCode}
                onSuccess={handlePaymentSuccess}
                onError={handlePaymentError}
                onSubscriberSelect={handleSubscriberSelect}
              />
            </div>
          </section>

          <section className="ads-panel xl:col-span-7 min-h-[420px] xl:min-h-0">
            <div className="ads-panel-header">
              <div>
                <h2 className="ads-panel-title">Payment History</h2>
                <p className="ads-panel-subtitle">
                  {subscriberCode ? `All receipts for code ${subscriberCode}` : "Search a subscriber to view receipts"}
                </p>
              </div>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <PaymentHistoryTable
                subscriberCode={subscriberCode}
                onError={handlePaymentError}
                refreshTrigger={refreshTrigger}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default PaymentsPage;