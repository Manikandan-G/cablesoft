import React from "react";
import SplitPageLayout from "../Layouts/SplitPageLayout";
import ManualBillingForm from "../Forms/ManualBillingForm";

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

const BillingPage = ({
  data,
  loading,
  error,
  searchTerm,
  onSearch,
  onClear,
  onEdit,
  onDelete,
  onRefresh,
  onFormSubmit,
  editingItem,
  setEditingItem,
  onSuccess,
  onError,
}) => {
  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Enhanced Page Header */}
      <div className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Billing Management</h1>
            <p className="text-sm text-gray-600 mt-1">
              Create, edit, and manage customer bills • {data?.length || 0} total bills
            </p>
          </div>
          
          {/* Status Indicators */}
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-gray-700">
                {data?.filter(bill => bill.status === 'paid').length || 0} Paid
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
              <span className="text-gray-700">
                {data?.filter(bill => bill.status === 'pending').length || 0} Pending
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span className="text-gray-700">
                {data?.filter(bill => bill.status === 'overdue').length || 0} Overdue
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <SplitPageLayout
          title="Bill Details"
          formComponent={
            <ManualBillingForm
              onSubmit={onFormSubmit}
              editingItem={editingItem}
              setEditingItem={setEditingItem}
              loading={loading}
              error={error}
              onSuccess={onSuccess}
              onError={onError}
            />
          }
          tableData={data}
          tableColumns={billingColumns}
          onEdit={onEdit}
          onDelete={onDelete}
          onRefresh={onRefresh}
          loading={loading}
          error={error}
          searchTerm={searchTerm}
          onSearch={onSearch}
          onClear={onClear}
          exportFileName="billing_data"
          idField="bill_id"
          showActions={true}
        />
      </div>
    </div>
  );
};

export default BillingPage;
