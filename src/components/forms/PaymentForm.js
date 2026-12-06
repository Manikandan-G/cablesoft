import React, { useState, useEffect, useCallback, useRef } from "react";
import { DatabaseService } from "../../services/databaseService";
import { getLocalDateString } from "../../utils/dateUtils";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const getBillAmountDue = (bill) =>
  Number(
    bill.amount_due ??
      Math.max(0, Number(bill.total_due || 0) - Number(bill.paid_amount || 0))
  );

const PaymentForm = ({ subscriberCode, onSuccess, onError, onSubscriberSelect, refreshTrigger = 0 }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [searchingSubscriber, setSearchingSubscriber] = useState(false);
  const [searchCode, setSearchCode] = useState("");
  const lastLoadedCodeRef = useRef("");
  const [formData, setFormData] = useState({
    amount: "",
    paymentMethod: "cash",
    notes: "",
    paymentDate: getLocalDateString(),
  });
  const [selectedBills, setSelectedBills] = useState([]);
  const [paymentResult, setPaymentResult] = useState(null);

  const resetForm = useCallback(() => {
    setFormData({
      amount: "",
      paymentMethod: "cash",
      notes: "",
      paymentDate: getLocalDateString(),
    });
  }, []);

  const loadSubscriberInfo = useCallback(
    async (code = subscriberCode) => {
      if (!code) return;
      setLoading(true);
      try {
        const subscriberData = await DatabaseService.getSubscriberByCode(code);
        if (subscriberData) {
          lastLoadedCodeRef.current = code;
          setSubscriber(subscriberData);
          const billsData = await DatabaseService.getBills(subscriberData.account_id);
          const unpaidBills = billsData.filter((bill) => bill.status !== "paid");
          setBills(unpaidBills);
          setSelectedBills(
            unpaidBills.map((bill) => ({
              bill_id: bill.bill_id,
              amount_due: getBillAmountDue(bill),
            }))
          );
        } else {
          setSubscriber(null);
          setBills([]);
          setSelectedBills([]);
        }
      } catch (error) {
        console.error("Error loading subscriber info:", error);
        onError && onError(error.message);
      } finally {
        setLoading(false);
      }
    },
    [subscriberCode, onError]
  );

  useEffect(() => {
    if (subscriberCode) {
      setSearchCode(subscriberCode);
      // Skip duplicate IPC calls if searchSubscriber just loaded this exact code
      if (lastLoadedCodeRef.current !== subscriberCode) {
        loadSubscriberInfo(subscriberCode);
      }
    } else {
      lastLoadedCodeRef.current = "";
      setSubscriber(null);
      setBills([]);
      setSelectedBills([]);
      setPaymentResult(null);
      resetForm();
    }
  }, [subscriberCode, loadSubscriberInfo, resetForm]);

  // Refresh subscriber balance & unpaid bills when payments are edited/deleted in PaymentHistoryTable
  useEffect(() => {
    if (!refreshTrigger || !lastLoadedCodeRef.current) return;
    loadSubscriberInfo(lastLoadedCodeRef.current);
  }, [refreshTrigger, loadSubscriberInfo]);

  const handleSearchCodeChange = (e) => {
    setSearchCode(e.target.value);
  };

  const searchSubscriber = useCallback(async (overrideCode) => {
    const trimmed = (overrideCode !== undefined ? overrideCode : searchCode).trim();
    if (!trimmed) {
      onError && onError("Please enter a subscriber code");
      return;
    }

    setSearchingSubscriber(true);
    try {
      const subscriberData = await DatabaseService.getSubscriberByCode(trimmed);
      if (subscriberData) {
        lastLoadedCodeRef.current = trimmed;
        setSubscriber(subscriberData);
        const billsData = await DatabaseService.getBills(subscriberData.account_id);
        const unpaidBills = billsData.filter((bill) => bill.status !== "paid");
        setBills(unpaidBills);
        setSelectedBills(
          unpaidBills.map((bill) => ({
            bill_id: bill.bill_id,
            amount_due: getBillAmountDue(bill),
          }))
        );

        if (onSubscriberSelect) {
          onSubscriberSelect(trimmed);
        }

        // shouldRefresh=false avoids double-fetching PaymentHistoryTable on initial search
        onSuccess && onSuccess("Subscriber found successfully", false);
      } else {
        setSubscriber(null);
        setBills([]);
        setSelectedBills([]);
        onError && onError("Subscriber not found");
      }
    } catch (error) {
      console.error("Error searching subscriber:", error);
      onError && onError(error.message);
    } finally {
      setSearchingSubscriber(false);
    }
  }, [searchCode, onSubscriberSelect, onSuccess, onError]);

  // Auto-search after 350ms pause when user types a valid street-connection code (e.g. 1-7)
  useEffect(() => {
    const trimmed = (searchCode || "").trim();
    if (!/^\d+-\d+$/.test(trimmed) || trimmed === lastLoadedCodeRef.current) {
      return undefined;
    }
    const timer = setTimeout(() => {
      searchSubscriber(trimmed);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchCode, searchSubscriber]);

  const handleSubscriberCodeKeyDown = (e) => {
    if (e.key === "Enter" || e.key === "Tab") {
      if (e.key === "Enter") e.preventDefault();
      const trimmed = (searchCode || "").trim();
      if (trimmed && trimmed !== lastLoadedCodeRef.current) {
        searchSubscriber(trimmed);
      }
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleBillSelection = (bill, isSelected) => {
    if (isSelected) {
      setSelectedBills(prev => [...prev, {
        bill_id: bill.bill_id,
        amount_due: getBillAmountDue(bill)
      }]);
    } else {
      setSelectedBills(prev => prev.filter(selected => selected.bill_id !== bill.bill_id));
    }
  };

  const getTotalAmountDue = () => {
    return selectedBills.reduce((total, bill) => total + bill.amount_due, 0);
  };

  const processPayment = async (e) => {
    e.preventDefault();
    
    if (!subscriber) return;
    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      onError && onError("Please enter a valid payment amount");
      return;
    }

    setProcessing(true);
    setPaymentResult(null);

    try {
      const paymentData = {
        account_id: subscriber.account_id,
        amount: parseFloat(formData.amount),
        payment_method: formData.paymentMethod,
        payment_date: formData.paymentDate,
        notes: formData.notes,
        bills: selectedBills
      };

      const result = await DatabaseService.processPayment(paymentData);
      
      if (result.success) {
        setPaymentResult(result.data);
        await loadSubscriberInfo(); // Refresh bills
        resetForm();
        onSuccess && onSuccess("Payment processed successfully");
      } else {
        onError && onError(result.error || "Failed to process payment");
      }
    } catch (error) {
      console.error("Error processing payment:", error);
      onError && onError(error.message);
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amount) => INR_FORMATTER.format(amount);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="ds-card" style={{ padding: 'var(--ds-space-400)' }}>
        <div className="animate-pulse">
          <div style={{ 
            height: '16px', 
            backgroundColor: 'var(--ds-border)', 
            borderRadius: 'var(--ds-border-radius)', 
            width: '33%', 
            marginBottom: 'var(--ds-space-200)' 
          }}></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ds-space-150)' }}>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)' }}></div>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)', width: '83%' }}></div>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)', width: '66%' }}></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Subscriber Search */}
      <div>
        <label className="ads-label">Subscriber Code</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchCode}
            onChange={handleSearchCodeChange}
            onKeyDown={handleSubscriberCodeKeyDown}
            onBlur={() => {
              const trimmed = (searchCode || "").trim();
              if (/^\d+-\d+$/.test(trimmed) && trimmed !== lastLoadedCodeRef.current) {
                searchSubscriber(trimmed);
              }
            }}
            enterKeyHint="search"
            placeholder="Enter code (e.g. 1-7)"
            className="ads-input flex-1"
            disabled={searchingSubscriber}
          />
          <button
            type="button"
            onClick={() => searchSubscriber()}
            disabled={searchingSubscriber || !searchCode.trim()}
            className="ads-btn ads-btn-primary"
          >
            {searchingSubscriber ? "Searching..." : "Search"}
          </button>
        </div>
      </div>

      {!subscriber ? (
        <div
          className="py-10 px-6 rounded-xl text-center"
          style={{
            backgroundColor: "var(--ds-surface-well)",
            border: "1px solid var(--ds-border)",
          }}
        >
          <svg className="w-10 h-10 mx-auto mb-3" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect x="8" y="12" width="32" height="22" rx="4" fill="var(--ads-amber)" />
            <rect x="13" y="17" width="6" height="10" rx="3" fill="#FFFFFF" />
            <rect x="22" y="18" width="12" height="3" rx="1.5" fill="#FFFFFF" />
            <rect x="22" y="23" width="9" height="3" rx="1.5" fill="#FFFFFF" />
          </svg>
          <h4 className="text-sm font-semibold" style={{ color: "var(--ds-text)" }}>
            Search a subscriber to record a payment
          </h4>
          <p className="text-xs mt-1" style={{ color: "var(--ds-text-subtlest)" }}>
            Enter code in format street-connection (e.g. 1-7) and press Enter
          </p>
        </div>
      ) : (
        <>
        {/* Subscriber Details Card - Atlassian Style */}
        <div className="ds-surface-sunken" style={{ padding: 'var(--ds-space-200)', borderRadius: 'var(--ds-border-radius-100)', border: '1px solid var(--ds-border)' }}>
          <h4 className="ds-heading-xsmall" style={{ marginBottom: 'var(--ds-space-200)' }}>Subscriber Details</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--ds-space-200)' }}>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Name:</span>
              <p className="ds-body ds-text subscriber-name">{subscriber.subscriber_name}</p>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Code:</span>
              <p className="ds-body ds-text">{subscriber.code}</p>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Area:</span>
              <p className="ds-body ds-text">{subscriber.area}</p>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Street:</span>
              <p className="ds-body ds-text">{subscriber.street}</p>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Service &amp; Plan:</span>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span className={`ds-badge ${subscriber.service_status === 'active' ? 'ds-badge-green' : subscriber.service_status === 'suspended' ? 'ds-badge-orange' : 'ds-badge-red'}`}>
                  {(subscriber.service_status || 'active').toUpperCase()}
                </span>
                <span className={`ads-lozenge ${subscriber.billing_type === 'prepaid' ? 'ads-lozenge-purple' : 'ads-lozenge-info'}`}>
                  {subscriber.billing_type === 'prepaid' ? 'PREPAID' : 'POSTPAID'}
                </span>
              </div>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Current Balance:</span>
              <p className={`ds-body ${(subscriber.opening_balance || 0) > 0 ? 'ds-text-accent-red' : 'ds-text-accent-green'}`} style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>
                {formatCurrency(subscriber.opening_balance || 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Outstanding Bills - Atlassian Style */}
        {bills.length > 0 && (
          <div style={{ 
            padding: 'var(--ds-space-200)', 
            borderRadius: 'var(--ds-border-radius-100)', 
            border: '1px solid var(--ds-border)',
            backgroundColor: 'var(--ds-background-accent-orange-subtler)'
          }}>
            <h4 className="ds-heading-xsmall ds-text-accent-orange" style={{ marginBottom: 'var(--ds-space-200)' }}>
              Outstanding Bills
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ds-space-100)', maxHeight: '180px', overflowY: 'auto' }}>
              {bills.map(bill => (
                <label key={bill.bill_id} className="flex items-center ds-surface" style={{ gap: 'var(--ds-space-150)', padding: 'var(--ds-space-100)', borderRadius: 'var(--ds-border-radius)', border: '1px solid var(--ds-border)' }}>
                  <input
                    type="checkbox"
                    checked={selectedBills.some(selected => selected.bill_id === bill.bill_id)}
                    onChange={(e) => handleBillSelection(bill, e.target.checked)}
                    className="ds-checkbox"
                    style={{ borderRadius: 'var(--ds-border-radius-050)' }}
                  />
                  <div className="flex-1 ds-body-small">
                    <div className="flex justify-between items-center">
                      <span className="ds-text" style={{ fontWeight: 'var(--ds-font-weight-medium)' }}>Bill #{bill.bill_id}</span>
                      <span className="ds-text-accent-red" style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>{formatCurrency(getBillAmountDue(bill))}</span>
                    </div>
                    <div className="flex justify-between items-center ds-text-subtle">
                      <span>Due: {formatDate(bill.due_date)}</span>
                      <span className={`ds-badge ${bill.status === 'paid' ? 'ds-badge-green' : bill.status === 'pending' ? 'ds-badge-orange' : 'ds-badge-red'}`}>
                        {bill.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
            {selectedBills.length > 0 && (
              <div style={{ 
                marginTop: 'var(--ds-space-200)', 
                padding: 'var(--ds-space-100)', 
                backgroundColor: 'var(--ds-background-accent-blue-subtler)',
                borderRadius: 'var(--ds-border-radius)'
              }}>
                <span className="ds-body ds-text-accent-blue" style={{ fontWeight: 'var(--ds-font-weight-medium)' }}>
                  Total Selected: {formatCurrency(getTotalAmountDue())}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Payment Form - Atlassian Style */}
        <form onSubmit={processPayment} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ds-space-200)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--ds-space-200)' }}>
            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Payment Amount *
              </label>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleInputChange}
                min="0.01"
                step="any"
                placeholder="Enter amount"
                className="ds-input"
                required
              />
              {selectedBills.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, amount: getTotalAmountDue().toFixed(2) }))}
                  className="ds-button ds-button-link ds-text-accent-blue"
                  style={{ 
                    marginTop: 'var(--ds-space-050)', 
                    fontSize: 'var(--ds-font-size-075)',
                    padding: 'var(--ds-space-025) 0'
                  }}
                >
                  Use total due: {formatCurrency(getTotalAmountDue())}
                </button>
              )}
            </div>

            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Payment Date *
              </label>
              <input
                type="date"
                name="paymentDate"
                value={formData.paymentDate}
                onChange={handleInputChange}
                className="ds-input"
                required
              />
            </div>

            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Payment Method
              </label>
              <select
                name="paymentMethod"
                value={formData.paymentMethod}
                onChange={handleInputChange}
                className="ds-input"
                style={{ 
                  appearance: 'none', 
                  backgroundImage: "url('data:image/svg+xml;charset=US-ASCII,<svg xmlns=\\\"http://www.w3.org/2000/svg\\\" viewBox=\\\"0 0 4 5\\\"><path fill=\\\"%23666\\\" d=\\\"M2 0L0 2h4zm0 5L0 3h4z\\\"/></svg>')", 
                  backgroundRepeat: 'no-repeat', 
                  backgroundPosition: 'right 12px center', 
                  backgroundSize: '12px', 
                  paddingRight: 'var(--ds-space-400)' 
                }}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online Payment</option>
                <option value="card">Card Payment</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
              Notes (Optional)
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={2}
              placeholder="Add any notes about this payment..."
              className="ds-input"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 'var(--ds-space-200)' }}>
            <button
              type="submit"
              disabled={processing || !formData.amount}
              className="ds-button ds-button-primary"
              style={{
                minWidth: '200px',
                padding: 'var(--ds-space-150) var(--ds-space-300)',
                opacity: (processing || !formData.amount) ? 0.6 : 1,
                cursor: (processing || !formData.amount) ? 'not-allowed' : 'pointer'
              }}
            >
              {processing ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--ds-space-100)' }}>
                  <div style={{ 
                    width: '16px', 
                    height: '16px', 
                    border: '2px solid currentColor', 
                    borderTop: '2px solid transparent', 
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                  }}></div>
                  <span>Processing...</span>
                </div>
              ) : (
                `Process Payment ${formData.amount ? `- ${formatCurrency(parseFloat(formData.amount))}` : ''}`
              )}
            </button>
          </div>
        </form>

        {/* Payment Result - Atlassian Style */}
        {paymentResult && (
          <div style={{ 
            padding: 'var(--ds-space-200)', 
            borderRadius: 'var(--ds-border-radius-100)', 
            border: '1px solid var(--ds-border)',
            backgroundColor: 'var(--ds-background-accent-green-subtler)'
          }}>
            <h4 className="ds-heading-xsmall ds-text-accent-green" style={{ marginBottom: 'var(--ds-space-200)' }}>Payment Processed Successfully</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--ds-space-200)' }}>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Payment ID:</span>
                <p className="ds-body ds-text">{paymentResult.payment_id}</p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Amount:</span>
                <p className="ds-body ds-text-accent-green" style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>{formatCurrency(paymentResult.amount)}</p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Method:</span>
                <p className="ds-body ds-text">{(paymentResult.payment_method || 'cash').replace('_', ' ').toUpperCase()}</p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Date:</span>
                <p className="ds-body ds-text">{formatDate(paymentResult.payment_date)}</p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Bills Paid:</span>
                <p className="ds-body ds-text">{paymentResult.bills_paid || 0}</p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Credit Balance:</span>
                <p className="ds-body ds-text-accent-green" style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>{formatCurrency(paymentResult.remaining_credit || 0)}</p>
              </div>
            </div>
            {paymentResult.notes && (
              <div style={{ marginTop: 'var(--ds-space-200)' }}>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Notes:</span>
                <p className="ds-body-small ds-text" style={{ fontStyle: 'italic' }}>{paymentResult.notes}</p>
              </div>
            )}
          </div>
        )}

        {/* No Bills Message - Atlassian Style */}
        {bills.length === 0 && (
          <div style={{ 
            textAlign: 'center', 
            padding: 'var(--ds-space-300)',
            borderRadius: 'var(--ds-border-radius-100)', 
            backgroundColor: 'var(--ds-background-accent-green-subtler)',
            border: '1px solid var(--ds-border)'
          }}>
            <div style={{ fontSize: '32px', marginBottom: 'var(--ds-space-100)' }}>✅</div>
            <h4 className="ds-heading-xsmall ds-text-accent-green" style={{ marginBottom: 'var(--ds-space-050)' }}>No outstanding bills</h4>
            <p className="ds-body-small ds-text-subtle">
              You can still process a payment to add credit to the account
            </p>
          </div>
        )}
          </>
        )}
    </div>
  );
};

export default PaymentForm;