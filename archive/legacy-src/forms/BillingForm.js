import React, { useState, useEffect } from "react";
import { DatabaseService } from "../../services/ipcService";

const BillingForm = ({ subscriberCode, onSuccess, onError }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [billDue, setBillDue] = useState(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [bill, setBill] = useState(null);

  useEffect(() => {
    if (subscriberCode) {
      loadSubscriberInfo();
    } else {
      setSubscriber(null);
      setBillDue(null);
      setBill(null);
    }
  }, [subscriberCode]);

  const loadSubscriberInfo = async () => {
    setLoading(true);
    try {
      const subscriberData = await DatabaseService.getSubscriberByCode(subscriberCode);
      if (subscriberData) {
        setSubscriber(subscriberData);
        const dueInfo = await DatabaseService.checkBillDue(subscriberData.account_id);
        setBillDue(dueInfo);
      } else {
        setSubscriber(null);
        setBillDue(null);
      }
    } catch (error) {
      console.error("Error loading subscriber info:", error);
      onError && onError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const generateBill = async () => {
    if (!subscriber) return;

    setProcessing(true);
    try {
      const result = await DatabaseService.generateBill(subscriber.account_id);
      if (result.success) {
        setBill(result.data);
        await loadSubscriberInfo();
        onSuccess && onSuccess("Bill generated successfully");
      } else {
        onError && onError(result.error || "Failed to generate bill");
      }
    } catch (error) {
      console.error("Error generating bill:", error);
      onError && onError(error.message);
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getServiceStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'text-green-600 bg-green-100';
      case 'suspended':
        return 'text-yellow-600 bg-yellow-100';
      case 'disconnected':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  if (loading) {
    return (
      <div className="ds-card">
        <div className="animate-pulse" style={{ padding: 'var(--ds-space-300)' }}>
          <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)', width: '33%', marginBottom: 'var(--ds-space-200)' }}></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ds-space-150)' }}>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)' }}></div>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)', width: '83%' }}></div>
            <div style={{ height: '16px', backgroundColor: 'var(--ds-border)', borderRadius: 'var(--ds-border-radius)', width: '66%' }}></div>
          </div>
        </div>
      </div>
    );
  }

  if (!subscriber) {
    return (
      <div className="ds-card" style={{ textAlign: 'center' }}>
        <div style={{ padding: 'var(--ds-space-400)' }}>
          <div style={{ position: 'relative', marginBottom: 'var(--ds-space-200)' }}>
            <div style={{ fontSize: '64px', opacity: 0.3 }}>📋</div>
            <div style={{ position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '64px', height: '64px', background: 'var(--ds-background-accent-blue-subtler)', borderRadius: '50%', filter: 'blur(20px)' }}></div>
            </div>
          </div>
          <h4 className="ds-heading-small" style={{ marginBottom: 'var(--ds-space-100)' }}>Enter a subscriber code to generate bills</h4>
          <p className="ds-body-small ds-text-subtle">Search for a subscriber using the format: street-connection</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ds-card-raised">
      {/* Header - Atlassian Style */}
      <div style={{ 
        padding: 'var(--ds-space-200) var(--ds-space-300)', 
        backgroundColor: 'var(--ds-background-accent-blue-subtler)', 
        borderBottom: '1px solid var(--ds-border)',
        borderRadius: 'var(--ds-border-radius-100) var(--ds-border-radius-100) 0 0'
      }}>
        <h3 className="ds-heading-small ds-text-accent-blue">Billing Information</h3>
      </div>

      {/* Content - Atlassian Style */}
      <div style={{ padding: 'var(--ds-space-300)', display: 'flex', flexDirection: 'column', gap: 'var(--ds-space-300)' }}>
        {/* Subscriber Details Card */}
        <div className="ds-surface-sunken" style={{ padding: 'var(--ds-space-200)', borderRadius: 'var(--ds-border-radius-100)', border: '1px solid var(--ds-border)' }}>
          <h4 className="ds-heading-xsmall" style={{ marginBottom: 'var(--ds-space-200)' }}>Subscriber Details</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--ds-space-200)' }}>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Name:</span>
              <p className="ds-body ds-text">{subscriber.subscriber_name}</p>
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
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Service Status:</span>
              <span className={`ds-badge ${getServiceStatusColor(subscriber.service_status).includes('green') ? 'ds-badge-green' : getServiceStatusColor(subscriber.service_status).includes('yellow') ? 'ds-badge-orange' : 'ds-badge-red'}`}>
                {(subscriber.service_status || 'active').toUpperCase()}
              </span>
            </div>
            <div>
              <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Monthly Amount:</span>
              <p className="ds-body ds-text" style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>{formatCurrency(subscriber.subscription_amount)}</p>
            </div>
          </div>
        </div>

        {/* Bill Status - Atlassian Style */}
        {billDue && (
          <div style={{ 
            padding: 'var(--ds-space-200)', 
            borderRadius: 'var(--ds-border-radius-100)', 
            border: '1px solid var(--ds-border)',
            backgroundColor: billDue.isDue ? 'var(--ds-background-accent-orange-subtler)' : 'var(--ds-background-accent-green-subtler)'
          }}>
            <h4 className={`ds-heading-xsmall ${billDue.isDue ? 'ds-text-accent-orange' : 'ds-text-accent-green'}`} style={{ marginBottom: 'var(--ds-space-200)' }}>
              Bill Status
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--ds-space-200)' }}>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Current Balance:</span>
                <p className={`ds-heading-small ${billDue.currentBalance < 0 ? 'ds-text-accent-red' : 'ds-text-accent-green'}`}>
                  {formatCurrency(billDue.currentBalance)}
                </p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Last Bill Date:</span>
                <p className="ds-body ds-text">
                  {subscriber.last_bill_date ? formatDate(subscriber.last_bill_date) : 'Never'}
                </p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Days Since Last Bill:</span>
                <p className={`ds-body ${billDue.daysSinceLastBill >= 30 ? 'ds-text-accent-red' : 'ds-text'}`} style={{ fontWeight: 'var(--ds-font-weight-medium)' }}>
                  {billDue.daysSinceLastBill} days
                </p>
              </div>
              <div>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Bill Due:</span>
                <span className={`ds-badge ${billDue.isDue ? 'ds-badge-orange' : 'ds-badge-green'}`}>
                  {billDue.isDue ? 'YES' : 'NO'}
                </span>
              </div>
            </div>
            {billDue.reason && (
              <div style={{ marginTop: 'var(--ds-space-200)' }}>
                <span className="ds-body-small ds-text-subtle" style={{ fontWeight: 'var(--ds-font-weight-medium)', display: 'block' }}>Reason:</span>
                <p className="ds-body ds-text">{billDue.reason}</p>
              </div>
            )}
          </div>
        )}

        {/* Generate Bill Button - Atlassian Style */}
        {billDue && billDue.isDue && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--ds-space-200) 0' }}>
            <button
              onClick={generateBill}
              disabled={processing}
              className={`ds-button ${processing ? 'ds-button-secondary' : 'ds-button-primary'}`}
              style={{ 
                minWidth: '140px',
                padding: 'var(--ds-space-100) var(--ds-space-250)',
                opacity: processing ? 0.6 : 1,
                cursor: processing ? 'not-allowed' : 'pointer'
              }}
            >
              {processing ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--ds-space-100)' }}>
                  <div className="animate-spin" style={{ 
                    width: '16px', 
                    height: '16px', 
                    border: '2px solid currentColor', 
                    borderTop: '2px solid transparent', 
                    borderRadius: '50%' 
                  }}></div>
                  <span>Generating...</span>
                </div>
              ) : (
                'Generate Bill'
              )}
            </button>
          </div>
        )}

        {/* Generated Bill Display - Atlassian Style */}
        {bill && (
          <div style={{ 
            padding: 'var(--ds-space-200)', 
            borderRadius: 'var(--ds-border-radius-100)', 
            border: '1px solid var(--ds-border)',
            backgroundColor: 'var(--ds-background-accent-blue-subtler)'
          }}>
            <h4 className="ds-heading-xsmall ds-text-accent-blue" style={{ marginBottom: 'var(--ds-space-200)' }}>Bill Generated Successfully</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-600">Bill ID:</span>
                <p className="text-gray-900">{bill.bill_id}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Bill Date:</span>
                <p className="text-gray-900">{formatDate(bill.bill_date)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Due Date:</span>
                <p className="text-gray-900">{formatDate(bill.due_date)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Subscription Amount:</span>
                <p className="text-gray-900">{formatCurrency(bill.subscription_amount)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Previous Balance:</span>
                <p className={`font-medium ${bill.previous_balance < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                  {formatCurrency(bill.previous_balance)}
                </p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Credit Applied:</span>
                <p className="text-green-600 font-medium">{formatCurrency(bill.credit_applied)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Amount Due:</span>
                <p className="text-blue-600 font-medium text-lg">{formatCurrency(bill.amount_due)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-600">Status:</span>
                <span className="inline-block px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                  {bill.status.toUpperCase()}
                </span>
              </div>
            </div>
            {bill.notes && (
              <div className="mt-3">
                <span className="font-medium text-gray-600">Notes:</span>
                <p className="text-gray-900 text-sm italic">{bill.notes}</p>
              </div>
            )}
          </div>
        )}

        {/* No Bill Due Message - Atlassian Style */}
        {billDue && !billDue.isDue && (
          <div style={{ 
            textAlign: 'center', 
            padding: 'var(--ds-space-300)',
            borderRadius: 'var(--ds-border-radius-100)', 
            backgroundColor: 'var(--ds-background-accent-green-subtler)',
            border: '1px solid var(--ds-border)'
          }}>
            <div style={{ fontSize: '32px', marginBottom: 'var(--ds-space-100)' }}>✅</div>
            <h4 className="ds-heading-xsmall ds-text-accent-green" style={{ marginBottom: 'var(--ds-space-050)' }}>No bill is due at this time</h4>
            <p className="ds-body-small ds-text-subtle">
              Current balance: <span className="ds-text-accent-green" style={{ fontWeight: 'var(--ds-font-weight-semibold)' }}>{formatCurrency(billDue.currentBalance)}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BillingForm;
