import React, { useState, useEffect } from "react";
import { DatabaseService } from "../../services/ipcService";
import DataTable from "../DataTable";
import ManualBillingForm from "../Forms/ManualBillingForm";
import { useToast } from "../Common/Toast";

const billingColumns = [
  {
    key: "bill_id",
    title: "Bill ID",
    defaultSortDirection: "desc",
    type: "text",
    width: "80px",
  },
  {
    key: "subscriber_name",
    title: "Customer",
    type: "text-with-subtitle",
    subtitleKey: "subscriber_code",
    customFont: "Bamini",
  },
  {
    key: "subscription_amount", 
    title: "Subscription",
    type: "currency",
    currency: "INR",
  },
  {
    key: "total_due",
    title: "Amount Due",
    type: "currency",
    currency: "INR", 
    defaultSortDirection: "desc",
  },
  {
    key: "bill_date",
    title: "Bill Date",
    type: "date",
    defaultSortDirection: "desc",
  },
  {
    key: "due_date",
    title: "Due Date", 
    type: "date",
    defaultSortDirection: "asc",
  },
  {
    key: "status",
    title: "Status",
    type: "badge",
    badgeColors: {
      paid: "ds-badge-green",
      pending: "ds-badge-orange", 
      overdue: "ds-badge-red",
      cancelled: "ds-badge-gray",
    },
  },
  {
    key: "previous_balance",
    title: "Prev Balance",
    type: "currency", 
    currency: "INR",
    width: "100px",
  },
];

const EnhancedBillingPage = () => {
  const [bills, setBills] = useState([]);
  const [filteredBills, setFilteredBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingBill, setEditingBill] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  const { showSuccess, showError } = useToast();

  // Load all bills
  const loadBills = async () => {
    setLoading(true);
    setError(null);
    try {
      const billsData = await DatabaseService.getAllBills();
      setBills(billsData || []);
      setFilteredBills(billsData || []);
    } catch (err) {
      console.error("Error loading bills:", err);
      setError(err.message);
      showError(`Error loading bills: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Initialize data
  useEffect(() => {
    loadBills();
  }, []);

  // Filter bills based on search
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredBills(bills);
    } else {
      const filtered = bills.filter(bill => 
        bill.subscriber_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bill.subscriber_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bill.bill_id?.toString().includes(searchTerm) ||
        bill.status?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredBills(filtered);
    }
  }, [searchTerm, bills]);

  // Handle bill creation/update
  const handleBillSubmit = async (billData) => {
    try {
      let result;
      
      if (billData.bill_id) {
        // Update existing bill
        result = await DatabaseService.updateBill(billData.bill_id, billData);
      } else {
        // Create new bill
        result = await DatabaseService.createBill(billData);
      }
      
      if (result.success) {
        await loadBills(); // Refresh bill list
        setEditingBill(null);
        showSuccess(billData.bill_id ? "Bill updated successfully" : "Bill created successfully");
      } else {
        showError(result.error || "Failed to save bill");
      }
    } catch (error) {
      console.error("Error saving bill:", error);
      showError(error.message);
    }
  };

  // Handle bill editing
  const handleEdit = (bill) => {
    setEditingBill(bill);
  };

  // Handle bill deletion
  const handleDelete = async (billId) => {
    try {
      const result = await DatabaseService.deleteBill(billId);
      if (result.success) {
        await loadBills(); // Refresh bill list
        showSuccess("Bill deleted successfully");
      } else {
        showError(result.error || "Failed to delete bill");
      }
    } catch (error) {
      console.error("Error deleting bill:", error);
      showError(error.message);
    }
  };

  // Handle bill cancellation (soft delete)
  const handleCancel = async (billId, reason) => {
    try {
      const result = await DatabaseService.cancelBill(billId, reason);
      if (result.success) {
        await loadBills(); // Refresh bill list
        const balanceAdjusted = result.data?.balanceAdjusted || 0;
        showSuccess(`Bill cancelled successfully. Balance adjusted by ₹${balanceAdjusted.toFixed(2)}`);
      } else {
        showError(result.error || "Failed to cancel bill");
      }
    } catch (error) {
      console.error("Error cancelling bill:", error);
      showError(error.message);
    }
  };

  // Handle search
  const handleSearch = (term) => {
    setSearchTerm(term);
  };

  const handleClearSearch = () => {
    setSearchTerm("");
  };

  // Calculate stats
  const stats = {
    total: bills.length,
    paid: bills.filter(bill => bill.status === 'paid').length,
    pending: bills.filter(bill => bill.status === 'pending').length,
    overdue: bills.filter(bill => bill.status === 'overdue').length,
  };

  return (
    <div className="h-full flex flex-col ds-surface">
      {/* Enhanced Header */}
      <div className="ds-surface-raised flex-shrink-0" style={{ 
        padding: 'var(--ds-space-300) var(--ds-space-400)', 
        borderBottom: '1px solid var(--ds-border)' 
      }}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold ds-text mb-2">Billing & Payments</h1>
            <p className="text-sm ds-text-subtle">
              Manage subscriber billing, process payments, and view transaction history • {stats.total} total bills
            </p>
          </div>
          
          {/* Status Cards */}
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-lg font-bold ds-text-accent-green">{stats.paid}</div>
              <div className="text-xs ds-text-subtle">Paid</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold ds-text-accent-orange">{stats.pending}</div>
              <div className="text-xs ds-text-subtle">Pending</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold ds-text-accent-red">{stats.overdue}</div>
              <div className="text-xs ds-text-subtle">Overdue</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side - Bill Form */}
        <div className="w-1/2 ds-surface-sunken overflow-y-auto" style={{ borderRight: '1px solid var(--ds-border)' }}>
          <div style={{ padding: 'var(--ds-space-300)' }}>
            <ManualBillingForm
              onSubmit={handleBillSubmit}
              editingItem={editingBill}
              setEditingItem={setEditingBill}
              loading={loading}
              error={error}
              onSuccess={showSuccess}
              onError={showError}
            />
          </div>
        </div>

        {/* Right Side - Bills Table */}
        <div className="w-1/2 ds-surface flex flex-col">
          {/* Search Bar Inside Table Area */}
          <div className="flex-shrink-0 ds-surface-raised" style={{ 
            padding: 'var(--ds-space-200)', 
            borderBottom: '1px solid var(--ds-border)' 
          }}>
            <div className="flex items-center gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 flex items-center pointer-events-none" style={{ paddingLeft: 'var(--ds-space-150)' }}>
                  <svg
                    className="ds-text-subtlest"
                    style={{ width: '20px', height: '20px' }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="ds-input text-base"
                  style={{ 
                    paddingLeft: 'calc(var(--ds-space-400) + 4px)',
                    paddingRight: searchTerm ? 'calc(var(--ds-space-400) + 4px)' : 'var(--ds-space-150)'
                  }}
                  placeholder="Search bills by customer name, code, or status..."
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute inset-y-0 right-0 flex items-center ds-text-subtlest hover:ds-text-subtle"
                    style={{ paddingRight: 'var(--ds-space-150)' }}
                  >
                    <svg
                      style={{ width: '20px', height: '20px' }}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                )}
              </div>
            </div>
            
            {searchTerm && (
              <div className="ds-body-small ds-text-subtle mt-2">
                {filteredBills.length === 0 ? 
                  `No results found for "${searchTerm}"` : 
                  `${filteredBills.length} result${filteredBills.length !== 1 ? 's' : ''} for "${searchTerm}"`
                }
              </div>
            )}
          </div>

          {/* Bills Table */}
          <div className="flex-1 overflow-hidden">
            <DataTable
              data={filteredBills}
              columns={billingColumns}
              title="Bills"
              loading={loading}
              error={error}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onCancel={handleCancel}
              onRefresh={loadBills}
              exportFileName="billing_data"
              idField="bill_id"
              enableSelection={true}
              enableExport={true}
              showActions={true}
              enablePrint={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default EnhancedBillingPage;