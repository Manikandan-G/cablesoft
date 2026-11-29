import React from "react";
import SplitPageLayout from "../Layouts/SplitPageLayout";
import ReceiptForm from "../Forms/ReceiptForm";

const receiptColumns = [
  {
    key: "receipt_id",
    title: "Receipt ID",
    defaultSortDirection: "desc",
    type: "text",
  },
  { key: "date", title: "Date", type: "date", defaultSortDirection: "desc" },
  {
    key: "amount",
    title: "Amount",
    type: "currency",
    defaultSortDirection: "desc",
  },
  { key: "vendor", title: "Vendor", type: "text", customFont: "Arial" },
  { key: "category", title: "Category", type: "badge" },
];

const ReceiptPage = ({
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
}) => {
  return (
    <SplitPageLayout
      title="Receipt Management"
      formComponent={
        <ReceiptForm
          onSubmit={onFormSubmit}
          editingItem={editingItem}
          setEditingItem={setEditingItem}
          loading={loading}
          error={error}
        />
      }
      tableData={data}
      tableColumns={receiptColumns}
      onEdit={onEdit}
      onDelete={onDelete}
      onRefresh={onRefresh}
      loading={loading}
      error={error}
      searchTerm={searchTerm}
      onSearch={onSearch}
      onClear={onClear}
      exportFileName="receipt_data"
      idField="receipt_id"
    />
  );
};

export default ReceiptPage;
