import React, { useState, useEffect, useCallback, useMemo } from "react";
import { DatabaseService } from "../../services/databaseService";
import ColumnVisibilityDropdown from "../common/ColumnVisibilityDropdown";

const BILL_HISTORY_COLUMNS = [
  { key: "bill_id", label: "Bill #" },
  { key: "bill_date", label: "Bill Date" },
  { key: "due_date", label: "Due Date" },
  { key: "total_due", label: "Amount" },
  { key: "status", label: "Status" },
  { key: "notes", label: "Notes" },
];

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const BillSortIcon = ({ field, sortField, sortDirection }) => {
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

const EditBillForm = ({ bill, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    subscription_amount: bill.subscription_amount ?? 0,
    bill_date: normalizeDateInput(bill.bill_date),
    due_date: normalizeDateInput(bill.due_date),
    previous_balance: bill.previous_balance ?? 0,
    credit_applied: bill.credit_applied ?? 0,
    status: bill.status || "pending",
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'subscription_amount' || name === 'previous_balance' || name === 'credit_applied' 
        ? parseFloat(value) || 0 
        : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amount_due = Math.max(0, Number(formData.subscription_amount || 0));
    onSave({
      ...formData,
      amount_due,
    });
  };

  const formatCurrency = (amount) => INR_FORMATTER.format(Number(amount || 0));

  const calculatedAmount = Math.max(0, Number(formData.subscription_amount || 0));

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Subscription Amount
        </label>
        <input
          type="number"
          name="subscription_amount"
          value={formData.subscription_amount}
          onChange={handleInputChange}
          step="any"
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Bill Date
          </label>
          <input
            type="date"
            name="bill_date"
            value={formData.bill_date}
            onChange={handleInputChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Due Date
          </label>
          <input
            type="date"
            name="due_date"
            value={formData.due_date}
            onChange={handleInputChange}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Previous Balance
          </label>
          <input
            type="number"
            name="previous_balance"
            value={formData.previous_balance}
            onChange={handleInputChange}
            step="any"
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Credit Applied
          </label>
          <input
            type="number"
            name="credit_applied"
            value={formData.credit_applied}
            onChange={handleInputChange}
            step="any"
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="p-3 bg-gray-50 rounded-md space-y-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-700">Cycle Bill Total</p>
          <p className="text-lg font-semibold text-blue-600">{formatCurrency(calculatedAmount)}</p>
        </div>
        <p className="text-xs text-gray-500">
          Status is automatically computed from recorded payments ({formatCurrency(bill.paid_amount || 0)} paid).
        </p>
      </div>

      <div className="flex justify-end space-x-3 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Save Changes
        </button>
      </div>
    </form>
  );
};

const BillingHistoryTable = ({ subscriberCode, onSuccess, onError, refreshTrigger }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sortField, setSortField] = useState('bill_date');
  const [sortDirection, setSortDirection] = useState('desc');
  const [editingBill, setEditingBill] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [hiddenColumns, setHiddenColumns] = useState(() => new Set());
  const isVisible = (key) => !hiddenColumns.has(key);
  const toggleColumn = (key) =>
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const loadBillHistory = useCallback(async () => {
    setLoading(true);
    try {
      const subscriberData = await DatabaseService.getSubscriberByCode(subscriberCode);
      if (subscriberData) {
        setSubscriber(subscriberData);
        const billsData = await DatabaseService.getBills(subscriberData.account_id);
        setBills(billsData);
      } else {
        setSubscriber(null);
        setBills([]);
      }
    } catch (error) {
      console.error("Error loading bill history:", error);
      onError && onError(error.message);
    } finally {
      setLoading(false);
    }
  }, [subscriberCode, onError]);

  useEffect(() => {
    if (subscriberCode) {
      loadBillHistory();
    } else {
      setSubscriber(null);
      setBills([]);
    }
  }, [subscriberCode, refreshTrigger, loadBillHistory]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedBills = useMemo(() => {
    return [...bills].sort((a, b) => {
      let aValue = a[sortField];
      let bValue = b[sortField];

      if (sortField.includes('date')) {
        aValue = new Date(aValue);
        bValue = new Date(bValue);
      }

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [bills, sortField, sortDirection]);

  const formatCurrency = (amount) => INR_FORMATTER.format(amount);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusColor = (status) => {
    switch ((status || "").toLowerCase()) {
      case "paid":
        return "ads-lozenge-success";
      case "partial":
        return "ads-lozenge-info";
      case "pending":
        return "ads-lozenge-warning";
      case "overdue":
        return "ads-lozenge-danger";
      default:
        return "ads-lozenge-neutral";
    }
  };

  const handleEditBill = async (billData) => {
    try {
      const result = await DatabaseService.updateBill(editingBill.bill_id, billData);
      if (result && result.success === false) {
        throw new Error(result.error || "Failed to update bill");
      }
      const editedId = editingBill.bill_id;
      setEditingBill(null);
      loadBillHistory();
      if (onSuccess) {
        onSuccess(`Bill #${editedId} updated successfully`);
      } else {
        onError && onError(null);
      }
    } catch (error) {
      console.error("Error updating bill:", error);
      onError && onError("Failed to update bill: " + error.message);
    }
  };

  const handleDeleteBill = async (billId) => {
    try {
      const result = await DatabaseService.deleteBill(billId);
      if (result && result.success === false) {
        throw new Error(result.error || "Failed to delete bill");
      }
      setDeleteConfirm(null);
      loadBillHistory();
      if (onSuccess) {
        onSuccess(`Bill #${billId} deleted successfully`);
      } else {
        onError && onError(null);
      }
    } catch (error) {
      console.error("Error deleting bill:", error);
      onError && onError("Failed to delete bill: " + error.message);
    }
  };

  const renderSortIcon = (field) => (
    <BillSortIcon field={field} sortField={sortField} sortDirection={sortDirection} />
  );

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
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
          No subscriber selected
        </p>
        <p className="text-xs mt-1">Search a subscriber code on the left to inspect their invoices</p>
      </div>
    );
  }

  const totalBilled = bills.reduce((sum, bill) => sum + Number(bill.total_due || 0), 0);
  const pendingCount = bills.filter((bill) => bill.status === "pending").length;
  const latestBillDate =
    bills.length > 0
      ? formatDate(
          [...bills].sort((a, b) => new Date(b.bill_date) - new Date(a.bill_date))[0].bill_date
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
            {bills.length} {bills.length === 1 ? "bill" : "bills"}
          </span>
          <ColumnVisibilityDropdown
            columns={BILL_HISTORY_COLUMNS}
            hiddenKeys={hiddenColumns}
            onToggle={toggleColumn}
            onShowAll={() => setHiddenColumns(new Set())}
          />
        </div>
      </div>

      {bills.length === 0 ? (
        <div className="py-10 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
          <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
            No bills found for this subscriber
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="ads-table">
              <thead>
                <tr>
                  {isVisible("bill_id") && (
                    <th className="cursor-pointer" onClick={() => handleSort("bill_id")}>
                      <div className="flex items-center gap-1">
                        <span>Bill #</span>
                        {renderSortIcon("bill_id")}
                      </div>
                    </th>
                  )}
                  {isVisible("bill_date") && (
                    <th className="cursor-pointer" onClick={() => handleSort("bill_date")}>
                      <div className="flex items-center gap-1">
                        <span>Bill Date</span>
                        {renderSortIcon("bill_date")}
                      </div>
                    </th>
                  )}
                  {isVisible("due_date") && (
                    <th className="cursor-pointer" onClick={() => handleSort("due_date")}>
                      <div className="flex items-center gap-1">
                        <span>Due Date</span>
                        {renderSortIcon("due_date")}
                      </div>
                    </th>
                  )}
                  {isVisible("total_due") && (
                    <th className="cursor-pointer text-right" onClick={() => handleSort("total_due")}>
                      <div className="flex items-center justify-end gap-1">
                        <span>Amount</span>
                        {renderSortIcon("total_due")}
                      </div>
                    </th>
                  )}
                  {isVisible("status") && (
                    <th className="cursor-pointer text-center" onClick={() => handleSort("status")}>
                      <div className="flex items-center justify-center gap-1">
                        <span>Status</span>
                        {renderSortIcon("status")}
                      </div>
                    </th>
                  )}
                  {isVisible("notes") && <th>Notes</th>}
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedBills.map((bill) => (
                  <tr key={bill.bill_id}>
                    {isVisible("bill_id") && (
                      <td className="font-semibold ads-tabular">#{bill.bill_id}</td>
                    )}
                    {isVisible("bill_date") && (
                      <td className="ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                        {formatDate(bill.bill_date)}
                      </td>
                    )}
                    {isVisible("due_date") && (
                      <td className="ads-tabular" style={{ color: "var(--ds-text-subtle)" }}>
                        {formatDate(bill.due_date)}
                      </td>
                    )}
                    {isVisible("total_due") && (
                      <td className="text-right font-semibold ads-tabular" style={{ color: "var(--ds-text-brand)" }}>
                        {formatCurrency(bill.total_due)}
                      </td>
                    )}
                    {isVisible("status") && (
                      <td className="text-center">
                        <span className={`ads-lozenge ${getStatusColor(bill.status)}`}>
                          {bill.status}
                        </span>
                      </td>
                    )}
                    {isVisible("notes") && (
                      <td className="max-w-[140px]" style={{ color: "var(--ds-text-subtle)" }}>
                        <div className="truncate" title={bill.notes}>
                          {bill.notes || "—"}
                        </div>
                      </td>
                    )}
                    <td className="text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setEditingBill(bill)}
                          className="ads-btn ads-btn-subtle p-1"
                          title="Edit bill"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(bill.bill_id)}
                          className="ads-btn ads-btn-subtle p-1"
                          style={{ color: "var(--ds-text-accent-red)" }}
                          title="Delete bill"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Total Bills</div>
              <div className="text-base font-semibold ads-tabular mt-0.5">{bills.length}</div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Total Amount</div>
              <div className="text-base font-semibold ads-tabular mt-0.5" style={{ color: "var(--ds-text-accent-green)" }}>
                {formatCurrency(totalBilled)}
              </div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Pending</div>
              <div className="text-base font-semibold ads-tabular mt-0.5" style={{ color: "var(--ds-text-accent-orange)" }}>
                {pendingCount}
              </div>
            </div>
            <div className="p-3 rounded" style={{ backgroundColor: "var(--ds-surface-sunken)", border: "1px solid var(--ds-border)" }}>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-subtlest)" }}>Latest Bill</div>
              <div className="text-sm font-semibold ads-tabular mt-1">{latestBillDate}</div>
            </div>
          </div>
        </>
      )}

      {/* Edit Bill Modal (ADS Dialog) */}
      {editingBill && (
        <div className="ads-modal-blanket">
          <div className="ads-modal">
            <div className="ads-modal-header">
              <h3 className="text-base font-semibold">Edit Bill #{editingBill.bill_id}</h3>
              <button onClick={() => setEditingBill(null)} className="ads-btn ads-btn-subtle px-2 py-0.5 text-lg">×</button>
            </div>
            <div className="ads-modal-body">
              <EditBillForm
                bill={editingBill}
                onSave={handleEditBill}
                onCancel={() => setEditingBill(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (ADS Danger Dialog) */}
      {deleteConfirm && (
        <div className="ads-modal-blanket">
          <div className="ads-modal" style={{ maxWidth: "400px" }}>
            <div className="ads-modal-header">
              <h3 className="text-base font-semibold" style={{ color: "var(--ds-text-accent-red)" }}>
                Delete Bill #{deleteConfirm}?
              </h3>
            </div>
            <div className="ads-modal-body">
              <p className="text-sm" style={{ color: "var(--ds-text-subtle)" }}>
                Are you sure you want to permanently delete this bill? This action cannot be undone.
              </p>
            </div>
            <div className="ads-modal-footer">
              <button onClick={() => setDeleteConfirm(null)} className="ads-btn ads-btn-subtle">
                Cancel
              </button>
              <button onClick={() => handleDeleteBill(deleteConfirm)} className="ads-btn ads-btn-danger">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillingHistoryTable;