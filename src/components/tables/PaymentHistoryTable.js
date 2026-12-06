import React, { useState, useEffect, useCallback, useMemo } from "react";
import { DatabaseService } from "../../services/databaseService";
import ColumnVisibilityDropdown from "../common/ColumnVisibilityDropdown";

const PAYMENT_HISTORY_COLUMNS = [
  { key: "payment_id", label: "Receipt #" },
  { key: "payment_date", label: "Date" },
  { key: "amount", label: "Amount" },
  { key: "payment_method", label: "Method" },
  { key: "notes", label: "Notes" },
  { key: "remaining_credit", label: "Credit" },
];

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const PaymentSortIcon = ({ field, sortField, sortDirection }) => {
  if (sortField !== field) {
    return <span className="text-gray-400">↕</span>;
  }
  return (
    <span className="text-blue-600">
      {sortDirection === "asc" ? "↑" : "↓"}
    </span>
  );
};

const normalizeDateInput = (val) => {
  const match = String(val || "").trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
};

const PaymentHistoryTable = ({ subscriberCode, onSuccess, onError, refreshTrigger }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sortField, setSortField] = useState('payment_date');
  const [sortDirection, setSortDirection] = useState('desc');
  const [editingPayment, setEditingPayment] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState(() => new Set());
  const isVisible = (key) => !hiddenColumns.has(key);
  const toggleColumn = (key) =>
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const loadPaymentHistory = useCallback(async () => {
    setLoading(true);
    try {
      const subscriberData = await DatabaseService.getSubscriberByCode(subscriberCode);
      if (subscriberData) {
        setSubscriber(subscriberData);
        const paymentsData = await DatabaseService.getPayments(subscriberData.account_id);
        setPayments(paymentsData);
      } else {
        setSubscriber(null);
        setPayments([]);
      }
    } catch (error) {
      console.error("Error loading payment history:", error);
      onError && onError(error.message);
    } finally {
      setLoading(false);
    }
  }, [subscriberCode, onError]);

  useEffect(() => {
    if (subscriberCode) {
      loadPaymentHistory();
    } else {
      setSubscriber(null);
      setPayments([]);
    }
  }, [subscriberCode, refreshTrigger, loadPaymentHistory]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedPayments = useMemo(() => {
    return [...payments].sort((a, b) => {
      let aValue = a[sortField];
      let bValue = b[sortField];

      if (sortField.includes('date')) {
        aValue = new Date(aValue);
        bValue = new Date(bValue);
      }

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (aValue instanceof Date && bValue instanceof Date) {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }

      return 0;
    });
  }, [payments, sortField, sortDirection]);

  const formatCurrency = (amount) => INR_FORMATTER.format(amount);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString) => {
    return new Date(dateString).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getPaymentMethodColor = (method) => {
    switch (method) {
      case "cash":
        return "ads-lozenge-success";
      case "bank_transfer":
      case "upi":
        return "ads-lozenge-info";
      case "cheque":
      case "online":
        return "ads-lozenge-purple";
      case "card":
        return "ads-lozenge-warning";
      default:
        return "ads-lozenge-neutral";
    }
  };

  const renderSortIcon = (field) => (
    <PaymentSortIcon field={field} sortField={sortField} sortDirection={sortDirection} />
  );

  const handleEditPayment = (payment) => {
    console.log("PaymentHistoryTable: Edit payment clicked", payment);
    setEditingPayment(payment);
    setShowEditModal(true);
  };

  const handleDeletePayment = async (payment) => {
    if (!window.confirm(`Are you sure you want to delete payment #${payment.payment_id}?`)) {
      return;
    }

    try {
      await DatabaseService.deletePayment(payment.payment_id);
      loadPaymentHistory();
      if (onSuccess) {
        onSuccess(`Payment #${payment.payment_id} deleted successfully`);
      }
    } catch (error) {
      console.error("PaymentHistoryTable: Error deleting payment:", error);
      onError && onError("Failed to delete payment: " + (error?.message || "Unknown error"));
    }
  };

  const handleSavePayment = async (paymentData) => {
    try {
      const editedId = editingPayment.payment_id;
      await DatabaseService.updatePayment(editedId, paymentData);

      setShowEditModal(false);
      setEditingPayment(null);
      loadPaymentHistory();
      if (onSuccess) {
        onSuccess(`Payment #${editedId} updated successfully`);
      }
    } catch (error) {
      console.error("PaymentHistoryTable: Error updating payment:", error);
      onError && onError("Failed to update payment: " + (error?.message || "Unknown error"));
    }
  };

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse py-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-8 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
        ))}
      </div>
    );
  }

  if (!subscriber) {
    return (
      <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
        <svg className="w-10 h-10 mx-auto mb-3 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
          No subscriber selected
        </p>
        <p className="text-xs mt-1">Search a subscriber code on the left to view payment receipts</p>
      </div>
    );
  }

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const latestPaymentDate =
    payments.length > 0
      ? formatDate(
          [...payments].sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date))[0].payment_date
        )
      : "N/A";

  return (
    <div className="space-y-4">
      {/* Compact Subscriber Strip */}
      <div
        className="flex items-center justify-between px-3.5 py-2.5 rounded text-sm"
        style={{
          backgroundColor: "var(--ds-surface-sunken)",
          border: "1px solid var(--ds-border)",
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold truncate subscriber-name">
            {subscriber.subscriber_name}
          </span>
          <span className="ads-lozenge ads-lozenge-info ads-tabular">{subscriber.code}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs ads-tabular" style={{ color: "var(--ds-text-subtlest)" }}>
            {payments.length} {payments.length === 1 ? "receipt" : "receipts"}
          </span>
          <ColumnVisibilityDropdown
            columns={PAYMENT_HISTORY_COLUMNS}
            hiddenKeys={hiddenColumns}
            onToggle={toggleColumn}
            onShowAll={() => setHiddenColumns(new Set())}
          />
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="py-10 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
          <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
            No payment history found
          </p>
          <p className="text-xs mt-1">No payments have been recorded for this subscriber yet</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="ads-table">
              <thead>
                <tr>
                  {isVisible("payment_id") && (
                    <th className="cursor-pointer" onClick={() => handleSort("payment_id")}>
                      <div className="flex items-center gap-1">
                        <span>Receipt #</span>
                        {renderSortIcon("payment_id")}
                      </div>
                    </th>
                  )}
                  {isVisible("payment_date") && (
                    <th className="cursor-pointer" onClick={() => handleSort("payment_date")}>
                      <div className="flex items-center gap-1">
                        <span>Date</span>
                        {renderSortIcon("payment_date")}
                      </div>
                    </th>
                  )}
                  {isVisible("amount") && (
                    <th className="cursor-pointer text-right" onClick={() => handleSort("amount")}>
                      <div className="flex items-center justify-end gap-1">
                        <span>Amount</span>
                        {renderSortIcon("amount")}
                      </div>
                    </th>
                  )}
                  {isVisible("payment_method") && (
                    <th className="cursor-pointer text-center" onClick={() => handleSort("payment_method")}>
                      <div className="flex items-center justify-center gap-1">
                        <span>Method</span>
                        {renderSortIcon("payment_method")}
                      </div>
                    </th>
                  )}
                  {isVisible("notes") && <th>Notes</th>}
                  {isVisible("remaining_credit") && (
                    <th className="cursor-pointer text-right" onClick={() => handleSort("remaining_credit")}>
                      <div className="flex items-center justify-end gap-1">
                        <span>Credit</span>
                        {renderSortIcon("remaining_credit")}
                      </div>
                    </th>
                  )}
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedPayments.map((payment) => (
                  <tr key={payment.payment_id}>
                    {isVisible("payment_id") && (
                      <td className="font-semibold ads-tabular">#{payment.payment_id}</td>
                    )}
                    {isVisible("payment_date") && (
                      <td className="ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                        {formatDateTime(payment.payment_date)}
                      </td>
                    )}
                    {isVisible("amount") && (
                      <td className="text-right font-semibold ads-tabular" style={{ color: "var(--ds-text-accent-green)" }}>
                        {formatCurrency(payment.amount)}
                      </td>
                    )}
                    {isVisible("payment_method") && (
                      <td className="text-center">
                        <span className={`ads-lozenge ${getPaymentMethodColor(payment.payment_method)}`}>
                          {(payment.payment_method || "cash").replace("_", " ")}
                        </span>
                      </td>
                    )}
                    {isVisible("notes") && (
                      <td className="max-w-[140px]" style={{ color: "var(--ds-text-subtle)" }}>
                        <div className="truncate" title={payment.notes}>
                          {payment.notes || "—"}
                        </div>
                      </td>
                    )}
                    {isVisible("remaining_credit") && (
                      <td className="text-right font-medium ads-tabular" style={{ color: "var(--ds-text-brand)" }}>
                        {formatCurrency(payment.remaining_credit || 0)}
                      </td>
                    )}
                    <td className="text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleEditPayment(payment)}
                          className="ads-btn ads-btn-subtle p-1"
                          title="Edit Payment"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeletePayment(payment)}
                          className="ads-btn ads-btn-subtle p-1"
                          style={{ color: "var(--ds-text-accent-red)" }}
                          title="Delete Payment"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Total Receipts</div>
              <div className="text-base font-semibold ads-tabular mt-0.5">{payments.length}</div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Total Collected</div>
              <div className="text-base font-semibold ads-tabular mt-0.5" style={{ color: "var(--ds-text-accent-green)" }}>
                {formatCurrency(totalPaid)}
              </div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Latest Payment</div>
              <div className="text-sm font-semibold ads-tabular mt-1">{latestPaymentDate}</div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Outstanding</div>
              <div className="text-base font-semibold ads-tabular mt-0.5" style={{ color: "var(--ds-text-accent-orange)" }}>
                {formatCurrency(subscriber.opening_balance > 0 ? subscriber.opening_balance : 0)}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Edit Payment Modal (ADS Dialog) */}
      {showEditModal && editingPayment && (
        <div className="ads-modal-blanket">
          <div className="ads-modal">
            <div className="ads-modal-header">
              <h3 className="text-base font-semibold">Edit Payment #{editingPayment.payment_id}</h3>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingPayment(null);
                }}
                className="ads-btn ads-btn-subtle px-2 py-0.5 text-lg"
              >
                ×
              </button>
            </div>
            <div className="ads-modal-body">
              <EditPaymentForm
                payment={editingPayment}
                onSave={handleSavePayment}
                onCancel={() => {
                  setShowEditModal(false);
                  setEditingPayment(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Edit Payment Form Component
const EditPaymentForm = ({ payment, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    amount: payment.amount,
    payment_date: normalizeDateInput(payment.payment_date),
    payment_method: payment.payment_method || 'cash',
    notes: payment.notes || ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedAmount = parseFloat(formData.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return;
    }
    onSave({
      ...formData,
      amount: parsedAmount,
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Amount
        </label>
        <input
          type="number"
          name="amount"
          min="0.01"
          step="any"
          value={formData.amount}
          onChange={handleChange}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Payment Date
        </label>
        <input
          type="date"
          name="payment_date"
          value={formData.payment_date}
          onChange={handleChange}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Payment Method
        </label>
        <select
          name="payment_method"
          value={formData.payment_method}
          onChange={handleChange}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Notes
        </label>
        <textarea
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          rows="3"
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div className="flex justify-end space-x-2 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-gray-600 bg-gray-200 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Save Changes
        </button>
      </div>
    </form>
  );
};

export default PaymentHistoryTable;