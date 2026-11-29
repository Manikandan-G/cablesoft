import React, { useState, useEffect } from "react";
import { DatabaseService } from "../../services/ipcService";

const ManualBillingForm = ({ 
  onSubmit, 
  editingItem, 
  setEditingItem, 
  loading, 
  error, 
  onSuccess, 
  onError 
}) => {
  const [formData, setFormData] = useState({
    subscriber_code: "",
    account_id: "",
    subscriber_name: "",
    subscription_amount: "",
    bill_date: new Date().toISOString().split('T')[0],
    due_date: "",
    previous_balance: "0",
    credit_applied: "0",
    amount_due: "",
    status: "pending",
    notes: ""
  });
  
  const [subscriberInfo, setSubscriberInfo] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchingSubscriber, setSearchingSubscriber] = useState(false);

  // Auto-fill form when editing
  useEffect(() => {
    if (editingItem) {
      setFormData({
        subscriber_code: editingItem.subscriber_code || "",
        account_id: editingItem.account_id || "",
        subscriber_name: editingItem.subscriber_name || "",
        subscription_amount: editingItem.subscription_amount || "",
        bill_date: editingItem.bill_date ? editingItem.bill_date.split('T')[0] : new Date().toISOString().split('T')[0],
        due_date: editingItem.due_date ? editingItem.due_date.split('T')[0] : "",
        previous_balance: editingItem.previous_balance || "0",
        credit_applied: editingItem.credit_applied || "0",
        amount_due: editingItem.amount_due || "",
        status: editingItem.status || "pending",
        notes: editingItem.notes || ""
      });
    } else {
      resetForm();
    }
  }, [editingItem]);

  // Auto-calculate due date when bill date changes
  useEffect(() => {
    if (formData.bill_date) {
      const billDate = new Date(formData.bill_date);
      const dueDate = new Date(billDate);
      dueDate.setDate(dueDate.getDate() + 30); // 30 days from bill date
      setFormData(prev => ({
        ...prev,
        due_date: dueDate.toISOString().split('T')[0]
      }));
    }
  }, [formData.bill_date]);

  // Auto-calculate amount due when subscription amount or previous balance changes
  useEffect(() => {
    const subscription = parseFloat(formData.subscription_amount) || 0;
    const previous = parseFloat(formData.previous_balance) || 0;
    const credit = parseFloat(formData.credit_applied) || 0;
    const totalDue = subscription + previous - credit;
    
    setFormData(prev => ({
      ...prev,
      amount_due: totalDue.toFixed(2)
    }));
  }, [formData.subscription_amount, formData.previous_balance, formData.credit_applied]);

  // Reset subscriber info when subscriber code is cleared
  useEffect(() => {
    if (!formData.subscriber_code.trim() && !editingItem) {
      setSubscriberInfo(null);
      setFormData(prev => ({
        ...prev,
        account_id: "",
        subscriber_name: "",
        subscription_amount: "",
        previous_balance: "0"
      }));
    }
  }, [formData.subscriber_code, editingItem]);

  const resetForm = () => {
    setFormData({
      subscriber_code: "",
      account_id: "",
      subscriber_name: "",
      subscription_amount: "",
      bill_date: new Date().toISOString().split('T')[0],
      due_date: "",
      previous_balance: "0",
      credit_applied: "0",
      amount_due: "",
      status: "pending",
      notes: ""
    });
    setSubscriberInfo(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubscriberCodeKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchSubscriber();
    }
  };

  const searchSubscriber = async () => {
    if (!formData.subscriber_code.trim()) {
      onError && onError("Please enter a subscriber code");
      return;
    }

    setSearchingSubscriber(true);
    try {
      const subscriber = await DatabaseService.getSubscriberByCode(formData.subscriber_code);
      if (subscriber) {
        setSubscriberInfo(subscriber);
        setFormData(prev => ({
          ...prev,
          account_id: subscriber.account_id,
          subscriber_name: subscriber.subscriber_name,
          subscription_amount: subscriber.subscription_amount?.toString() || "",
          previous_balance: subscriber.opening_balance?.toString() || "0"
        }));
        onSuccess && onSuccess("Subscriber found successfully");
      } else {
        setSubscriberInfo(null);
        onError && onError("Subscriber not found");
      }
    } catch (error) {
      console.error("Error searching subscriber:", error);
      onError && onError(error.message);
    } finally {
      setSearchingSubscriber(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.account_id) {
      onError && onError("Please search and select a subscriber first");
      return;
    }

    setIsSubmitting(true);
    try {
      const billData = {
        ...formData,
        subscription_amount: parseFloat(formData.subscription_amount) || 0,
        previous_balance: parseFloat(formData.previous_balance) || 0,
        credit_applied: parseFloat(formData.credit_applied) || 0,
        amount_due: parseFloat(formData.amount_due) || 0,
        bill_date: new Date(formData.bill_date).toISOString(),
        due_date: new Date(formData.due_date).toISOString(),
      };

      if (editingItem) {
        billData.bill_id = editingItem.bill_id;
      }

      await onSubmit(billData);
      
      if (!editingItem) {
        resetForm();
      }
      setEditingItem && setEditingItem(null);
      
    } catch (error) {
      console.error("Error submitting bill:", error);
      onError && onError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    resetForm();
    setEditingItem && setEditingItem(null);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="ds-card-raised">
      {/* Header - Atlassian Style */}
      <div style={{ 
        padding: 'var(--ds-space-200) var(--ds-space-300)', 
        backgroundColor: 'var(--ds-background-accent-blue-subtler)', 
        borderBottom: '1px solid var(--ds-border)',
        borderRadius: 'var(--ds-border-radius-100) var(--ds-border-radius-100) 0 0'
      }}>
        <h3 className="text-xl font-semibold ds-text-accent-blue">
          {editingItem ? "Edit Bill" : "Create New Bill"}
        </h3>
        <p className="text-sm ds-text-subtle mt-1">
          {editingItem ? "Update bill information" : "Generate a manual bill for a subscriber"}
        </p>
      </div>

      <div className="p-6 space-y-6">
        {/* Subscriber Search Section - Atlassian Style */}
        <div className="ds-surface-sunken rounded-lg p-4" style={{ border: '1px solid var(--ds-border)' }}>
          <h4 className="text-base font-medium ds-text mb-3">Subscriber Information</h4>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                Subscriber Code *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  name="subscriber_code"
                  value={formData.subscriber_code}
                  onChange={handleInputChange}
                  onKeyPress={handleSubscriberCodeKeyPress}
                  placeholder="Enter subscriber code (e.g., 1-123)"
                  className="ds-input flex-1"
                  disabled={!!editingItem}
                />
                <button
                  type="button"
                  onClick={searchSubscriber}
                  disabled={searchingSubscriber || !!editingItem}
                  className="ds-button ds-button-primary px-4 py-2 text-sm"
                >
                  {searchingSubscriber ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Search
                    </div>
                  ) : (
                    "Search"
                  )}
                </button>
              </div>
            </div>
            
            <div>
              <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                Account ID
              </label>
              <input
                type="text"
                name="account_id"
                value={formData.account_id}
                className="ds-input"
                style={{ backgroundColor: 'var(--ds-surface-sunken)' }}
                disabled
              />
            </div>
          </div>

          {subscriberInfo && (
            <div className="mt-4 p-3 rounded-lg" style={{ 
              backgroundColor: 'var(--ds-background-accent-green-subtler)', 
              border: '1px solid var(--ds-border-accent-green)' 
            }}>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium ds-text-accent-green">Name:</span>
                  <p className="ds-text-accent-green" style={{ fontFamily: "'Bamini', Arial, sans-serif" }}>
                    {subscriberInfo.subscriber_name}
                  </p>
                </div>
                <div>
                  <span className="font-medium ds-text-accent-green">Area:</span>
                  <p className="ds-text-accent-green">{subscriberInfo.area}</p>
                </div>
                <div>
                  <span className="font-medium ds-text-accent-green">Street:</span>
                  <p className="ds-text-accent-green">{subscriberInfo.street}</p>
                </div>
                <div>
                  <span className="font-medium ds-text-accent-green">Status:</span>
                  <span className={`ds-badge ${
                    subscriberInfo.service_status === 'active' ? 'ds-badge-green' : 'ds-badge-red'
                  }`}>
                    {subscriberInfo.service_status?.toUpperCase() || 'ACTIVE'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bill Details Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-4">
              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Subscriber Name *
                </label>
                <input
                  type="text"
                  name="subscriber_name"
                  value={formData.subscriber_name}
                  onChange={handleInputChange}
                  className="ds-input text-base"
                  style={{ fontFamily: "'Bamini', Arial, sans-serif" }}
                  required
                />
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Subscription Amount *
                </label>
                <input
                  type="number"
                  name="subscription_amount"
                  value={formData.subscription_amount}
                  onChange={handleInputChange}
                  min="0"
                  step="0.01"
                  className="ds-input text-base"
                  placeholder="₹ 0.00"
                  required
                />
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Bill Date *
                </label>
                <input
                  type="date"
                  name="bill_date"
                  value={formData.bill_date}
                  onChange={handleInputChange}
                  className="ds-input text-base"
                  required
                />
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Due Date *
                </label>
                <input
                  type="date"
                  name="due_date"
                  value={formData.due_date}
                  onChange={handleInputChange}
                  className="ds-input text-base"
                  required
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Previous Balance
                </label>
                <input
                  type="number"
                  name="previous_balance"
                  value={formData.previous_balance}
                  onChange={handleInputChange}
                  step="0.01"
                  className="ds-input text-base"
                  placeholder="₹ 0.00"
                />
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Credit Applied
                </label>
                <input
                  type="number"
                  name="credit_applied"
                  value={formData.credit_applied}
                  onChange={handleInputChange}
                  min="0"
                  step="0.01"
                  className="ds-input text-base"
                  placeholder="₹ 0.00"
                />
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Amount Due (Auto-calculated)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    name="amount_due"
                    value={formData.amount_due}
                    className="ds-input text-base font-semibold ds-text-accent-blue"
                    style={{ backgroundColor: 'var(--ds-background-accent-blue-subtler)' }}
                    disabled
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 ds-text-accent-blue text-sm font-medium">
                    {formData.amount_due && formatCurrency(parseFloat(formData.amount_due))}
                  </div>
                </div>
              </div>

              <div>
                <label className="ds-body-small ds-text-subtle block font-medium mb-1">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  className="ds-input text-base"
                  style={{ 
                    appearance: 'none', 
                    backgroundImage: "url('data:image/svg+xml;charset=US-ASCII,<svg xmlns=\\\"http://www.w3.org/2000/svg\\\" viewBox=\\\"0 0 4 5\\\"><path fill=\\\"%23666\\\" d=\\\"M2 0L0 2h4zm0 5L0 3h4z\\\"/></svg>')", 
                    backgroundRepeat: 'no-repeat', 
                    backgroundPosition: 'right 12px center', 
                    backgroundSize: '12px', 
                    paddingRight: 'var(--ds-space-400)' 
                  }}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes (Optional)
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={3}
              placeholder="Add any notes about this bill..."
              className="ds-input"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={handleCancel}
              className="ds-button ds-button-secondary px-6 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !formData.account_id}
              className="ds-button ds-button-primary px-6 py-2"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  {editingItem ? "Updating..." : "Creating..."}
                </div>
              ) : (
                editingItem ? "Update Bill" : "Create Bill"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManualBillingForm;