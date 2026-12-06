import React, { useState, useEffect, useCallback, useRef } from "react";
import { DatabaseService } from "../../services/databaseService";
import { getLocalDateString, roundCurrency } from "../../utils/dateUtils";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const getDefaultDates = (billingType = "postpaid") => {
  const now = new Date();
  const isPrepaid = billingType === "prepaid";
  const due = isPrepaid
    ? now
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  return {
    billDate: getLocalDateString(now),
    dueDate: getLocalDateString(due),
  };
};

const BillingForm = ({ subscriberCode, onSuccess, onError, onSubscriberSelect, refreshTrigger = 0 }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [searchingSubscriber, setSearchingSubscriber] = useState(false);
  const [searchCode, setSearchCode] = useState("");
  const lastFetchedCodeRef = useRef("");
  const [formData, setFormData] = useState(() => ({
    ...getDefaultDates(),
    notes: "",
  }));
  const [billResult, setBillResult] = useState(null);

  const handleSubscriberSearch = useCallback(
    async (code) => {
      const trimmed = (code || "").trim();
      if (!trimmed) return;

      setSearchingSubscriber(true);
      try {
        const subscriberData = await DatabaseService.getSubscriberByCode(trimmed);
        if (subscriberData) {
          lastFetchedCodeRef.current = trimmed;
          setSubscriber(subscriberData);
          setFormData((prev) => ({
            ...prev,
            ...getDefaultDates(subscriberData.billing_type || "postpaid"),
          }));
          if (onSubscriberSelect) {
            onSubscriberSelect(trimmed);
          }
          // Pass shouldRefresh=false so searching doesn't trigger a redundant full-table getAllBills()
          onSuccess && onSuccess("Subscriber found successfully", false);
        } else {
          setSubscriber(null);
          onError && onError("Subscriber not found");
        }
      } catch (error) {
        console.error("BillingForm: Error searching subscriber:", error);
        setSubscriber(null);
        onError && onError("Error searching for subscriber");
      } finally {
        setSearchingSubscriber(false);
      }
    },
    [onSubscriberSelect, onSuccess, onError]
  );

  useEffect(() => {
    if (subscriberCode && subscriberCode !== lastFetchedCodeRef.current) {
      setSearchCode(subscriberCode);
      handleSubscriberSearch(subscriberCode);
    }
  }, [subscriberCode, handleSubscriberSearch]);

  // Refresh current subscriber balance when bills are edited/deleted in BillingHistoryTable
  useEffect(() => {
    if (!refreshTrigger || !lastFetchedCodeRef.current) return;
    let isMounted = true;
    DatabaseService.getSubscriberByCode(lastFetchedCodeRef.current)
      .then((refreshed) => {
        if (isMounted && refreshed) {
          setSubscriber(refreshed);
        }
      })
      .catch((err) => {
        console.error("BillingForm: Error refreshing subscriber:", err);
      });
    return () => {
      isMounted = false;
    };
  }, [refreshTrigger]);

  // Auto-search after 350ms pause when user types a valid street-connection code (e.g. 1-7)
  useEffect(() => {
    const trimmed = (searchCode || "").trim();
    if (!/^\d+-\d+$/.test(trimmed) || trimmed === lastFetchedCodeRef.current) {
      return undefined;
    }
    const timer = setTimeout(() => {
      handleSubscriberSearch(trimmed);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchCode, handleSubscriberSearch]);

  const handleGenerateBill = async (e) => {
    e.preventDefault();
    
    if (!subscriber) {
      onError && onError("Please search for a subscriber first");
      return;
    }

    setProcessing(true);
    setBillResult(null);

    try {
      const subscription_amount = roundCurrency(subscriber.subscription_amount || 0);
      const previous_balance = roundCurrency(subscriber.opening_balance || 0);

      const billData = {
        account_id: subscriber.account_id,
        subscription_amount,
        bill_date: formData.billDate,
        due_date: formData.dueDate,
        previous_balance,
        amount_due: subscription_amount,
        notes: formData.notes,
      };

      const result = await DatabaseService.createBill(billData);

      if (!result || result.success === false) {
        throw new Error(result?.error || "Failed to generate bill");
      }

      const created = result.data || result;
      const formattedResult = {
        bill_id: created.bill_id || 'Unknown',
        total_due: created.total_due ?? subscription_amount,
        credit_applied: created.credit_applied || 0,
        status: created.status || 'pending',
      };

      setBillResult(formattedResult);
      onSuccess && onSuccess(`Bill generated successfully! Bill ID: ${formattedResult.bill_id}`);

      // Reload subscriber so opening_balance reflects the new bill immediately
      const codeToReload =
        subscriber.code || `${subscriber.street_id}-${subscriber.connection_id}`;
      const refreshed = await DatabaseService.getSubscriberByCode(codeToReload);
      if (refreshed) {
        setSubscriber(refreshed);
      }

      // Reset form with local dates matching subscriber's billing type
      setFormData({
        ...getDefaultDates(subscriber.billing_type || "postpaid"),
        notes: "",
      });
    } catch (error) {
      console.error("BillingForm: Error generating bill:", error);
      onError && onError("Failed to generate bill: " + error.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "billDate" && subscriber?.billing_type === "prepaid") {
        next.dueDate = value;
      }
      return next;
    });
  };

  const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

  return (
    <div className="space-y-5">
      {/* Subscriber Search */}
      <div>
        <label className="ads-label">Subscriber Code</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Tab") {
                if (e.key === "Enter") e.preventDefault();
                if (searchCode.trim() && searchCode.trim() !== lastFetchedCodeRef.current) {
                  handleSubscriberSearch(searchCode);
                }
              }
            }}
            onBlur={() => {
              const trimmed = (searchCode || "").trim();
              if (/^\d+-\d+$/.test(trimmed) && trimmed !== lastFetchedCodeRef.current) {
                handleSubscriberSearch(trimmed);
              }
            }}
            enterKeyHint="search"
            placeholder="Enter code (e.g. 1-7)"
            className="ads-input flex-1"
          />
          <button
            type="button"
            onClick={() => handleSubscriberSearch(searchCode)}
            disabled={searchingSubscriber || !searchCode.trim()}
            className="ads-btn ads-btn-primary"
          >
            {searchingSubscriber ? "Searching..." : "Search"}
          </button>
        </div>
      </div>

      {/* Subscriber Summary (ADS Section Message) */}
      {subscriber && (
        <div className="ads-section-message ads-section-message-info flex-col gap-3">
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-accent-blue)" }}>
              Subscriber Summary
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`ads-lozenge ${
                  subscriber.billing_type === "prepaid"
                    ? "ads-lozenge-purple"
                    : "ads-lozenge-info"
                }`}
              >
                {subscriber.billing_type === "prepaid" ? "Prepaid" : "Postpaid"}
              </span>
              <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                {subscriber.code || `${subscriber.street_id}-${subscriber.connection_id}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 w-full text-sm">
            <div>
              <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>Name</div>
              <div className="font-semibold subscriber-name">
                {subscriber.subscriber_name}
              </div>
            </div>
            <div>
              <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>Location</div>
              <div className="font-medium truncate">
                {subscriber.area} · {subscriber.street}
              </div>
            </div>
            <div>
              <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>Monthly Plan</div>
              <div className="font-semibold ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                {formatCurrency(subscriber.subscription_amount)}
              </div>
            </div>
            <div>
              <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>Current Balance</div>
              <div
                className="font-semibold ads-tabular"
                style={{
                  color:
                    subscriber.opening_balance > 0
                      ? "var(--ds-text-accent-red)"
                      : "var(--ds-text-accent-green)",
                }}
              >
                {formatCurrency(subscriber.opening_balance || 0)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bill Generation Form */}
      {subscriber && (
        <form onSubmit={handleGenerateBill} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="ads-label">Bill Date *</label>
              <input
                type="date"
                name="billDate"
                value={formData.billDate}
                onChange={handleInputChange}
                className="ads-input"
                required
              />
            </div>

            <div>
              <label className="ads-label">Due Date *</label>
              <input
                type="date"
                name="dueDate"
                value={formData.dueDate}
                onChange={handleInputChange}
                className="ads-input"
                required
              />
            </div>
          </div>

          <div>
            <label className="ads-label">Notes (Optional)</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows="2"
              placeholder="Add any additional notes for this bill..."
              className="ads-input"
            />
          </div>

          {/* Invoice Breakdown Preview */}
          <div
            className="p-3.5 rounded space-y-1.5 text-sm"
            style={{
              backgroundColor: "var(--ds-surface-sunken)",
              border: "1px solid var(--ds-border)",
            }}
          >
            <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--ds-text-subtlest)" }}>
              Invoice Preview
            </div>
            <div className="flex justify-between">
              <span style={{ color: "var(--ds-text-subtle)" }}>Bill Charge (This Cycle)</span>
              <span className="font-medium ads-tabular">{formatCurrency(subscriber.subscription_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: "var(--ds-text-subtle)" }}>Previous Balance</span>
              <span
                className="font-medium ads-tabular"
                style={{
                  color:
                    subscriber.opening_balance > 0
                      ? "var(--ds-text-accent-red)"
                      : "var(--ds-text-accent-green)",
                }}
              >
                {formatCurrency(subscriber.opening_balance || 0)}
              </span>
            </div>
            {(subscriber.opening_balance || 0) < 0 && (
              <div className="flex justify-between">
                <span style={{ color: "var(--ds-text-subtle)" }}>Credit Auto-Applied</span>
                <span className="font-medium ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                  -{formatCurrency(Math.min(subscriber.subscription_amount || 0, Math.abs(subscriber.opening_balance || 0)))}
                </span>
              </div>
            )}
            <div
              className="flex justify-between pt-2 mt-1 font-semibold"
              style={{ borderTop: "1px solid var(--ds-border)" }}
            >
              <span>Projected Account Balance</span>
              <span className="ads-tabular" style={{ color: "var(--ds-text-brand)" }}>
                {formatCurrency(roundCurrency((subscriber.subscription_amount || 0) + (subscriber.opening_balance || 0)))}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={processing || !subscriber}
            className="ads-btn ads-btn-primary w-full py-2"
          >
            {processing ? "Generating Bill..." : "Generate Bill"}
          </button>
        </form>
      )}

      {/* Bill Success Callout */}
      {billResult && (
        <div className="ads-section-message ads-section-message-success flex-col gap-1.5">
          <div className="font-semibold text-sm" style={{ color: "var(--ds-text-accent-green)" }}>
            Bill Generated Successfully
          </div>
          <div className="text-xs space-y-0.5 ads-tabular" style={{ color: "var(--ds-text)" }}>
            <div>Bill ID: <strong>#{billResult.bill_id || "N/A"}</strong></div>
            <div>Amount Due: <strong>{formatCurrency(billResult.total_due || 0)}</strong></div>
            <div>Status: <span className="ads-lozenge ads-lozenge-warning ml-1">{billResult.status || "Pending"}</span></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillingForm;