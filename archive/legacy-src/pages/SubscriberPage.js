import React, { useState, useEffect } from "react";
import SplitPageLayout from "../Layouts/SplitPageLayout";
import SubscriberForm from "../Forms/SubscriberForm";
import BillStatusBadge from "../Common/BillStatusBadge";
import { getBulkSubscriberBillStatus } from "../../utils/billStatusUtils";

console.log('SubscriberPage: Module loaded, getBulkSubscriberBillStatus:', typeof getBulkSubscriberBillStatus);

// const subscriberColumns = [
//   {
//     key: "subscriber_name",
//     title: "SUBSCRIBER NAME",
//     type: "text",
//     customFont: "Bamini",
//   },
//   { key: "code", title: "CODE", defaultSortDirection: "asc", type: "text" },
//   { key: "box_no", title: "BOX NO", type: "text" },
//   { key: "area", title: "AREA", type: "text" },
//   { key: "street", title: "STREET", type: "text" },
//   {
//     key: "advance_amount",
//     title: "ADVANCE",
//     type: "currency",
//     defaultSortDirection: "desc",
//   },
//   {
//     key: "subscription_amount",
//     title: "SUBSCRIPTION",
//     type: "currency",
//     defaultSortDirection: "desc",
//   },
//   {
//     key: "opening_balance",
//     title: "OPENING BALANCE",
//     type: "currency",
//     defaultSortDirection: "desc",
//   },
//   {
//     key: "last_bill_date",
//     title: "LAST BILL DATE",
//     type: "date",
//     defaultSortDirection: "desc",
//   },
// ];

const subscriberColumns = [
  {
    key: "street_id",
    title: "STREET ID",
    type: "number",
    defaultSortDirection: "asc",
  },
  {
    key: "connection_id",
    title: "CONNECTION ID",
    type: "number",
    defaultSortDirection: "asc",
  },
  {
    key: "name",
    title: "SUBSCRIBER NAME",
    type: "text",
    customFont: "Bamini",
  },
  {
    key: "bill_status",
    title: "STATUS",
    type: "custom",
    customRender: (item, billStatuses) => {
      console.log('CustomRender: Called for item:', item.account_id);
      // Simple test - just return text first
      return <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">TEST</span>;
    },
  },
];

const SubscriberPage = ({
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
  currentSubmenu = "add",
  areas = [], // Array of area options from database
  streets = [], // Array of street options from database
  onActivateConnection,
  onDeactivateConnection,
  onActivateAccount,
  onDeactivateAccount,
}) => {
  console.log('SubscriberPage: Component rendering with data length:', data?.length, 'currentSubmenu:', currentSubmenu);
  const [scrollToItem, setScrollToItem] = useState(null);
  const [billStatuses, setBillStatuses] = useState(new Map());
  const [statusLoading, setStatusLoading] = useState(false);

  // Clear scroll item when submenu changes
  useEffect(() => {
    setScrollToItem(null);
  }, [currentSubmenu]);

  // Fetch bill statuses when data changes
  useEffect(() => {
    const fetchBillStatuses = async () => {
      if (!data || data.length === 0) {
        console.log('SubscriberPage: No data to fetch statuses for');
        setBillStatuses(new Map());
        return;
      }

      console.log('SubscriberPage: Fetching bill statuses for', data.length, 'subscribers');
      setStatusLoading(true);
      try {
        const statuses = await getBulkSubscriberBillStatus(data);
        console.log('SubscriberPage: Got bill statuses:', statuses.size, 'statuses');
        setBillStatuses(statuses);
      } catch (error) {
        console.error('SubscriberPage: Error fetching bill statuses:', error);
        setBillStatuses(new Map());
      } finally {
        setStatusLoading(false);
      }
    };

    fetchBillStatuses();
  }, [data]);
  // Filter data based on current submenu
  const getFilteredData = () => {
    switch (currentSubmenu) {
      case "add":
        return data.filter((item) => item.account_state === 1); // Show active accounts in add mode too
      case "edit":
        return data.filter((item) => item.account_state === 1); // Show active accounts
      case "deactivated":
        return data.filter((item) => item.account_state === 0); // Show deactivated accounts
      default:
        return data;
    }
  };

  const filteredData = getFilteredData();

  // Get page title based on submenu
  const getPageTitle = () => {
    switch (currentSubmenu) {
      case "add":
        return "Add Subscriber";
      case "edit":
        return "Edit Subscribers";
      case "deactivated":
        return "Deactivated Subscribers";
      default:
        return "Subscriber Management";
    }
  };

  // Enhanced form submit handler that scrolls to newly added subscriber
  const handleEnhancedFormSubmit = async (itemData) => {
    const result = await onFormSubmit(itemData);
    if (result && result.success && result.data) {
      // Scroll to newly added/updated subscriber
      setScrollToItem({
        account_id: result.data.account_id,
        code: result.data.code || `${result.data.street_id}-${result.data.connection_id}`
      });
    }
    return result;
  };

  // Handler for when a subscriber is found via code lookup
  const handleSubscriberFound = (subscriber) => {
    if (subscriber) {
      setScrollToItem({
        account_id: subscriber.account_id,
        code: subscriber.code || `${subscriber.street_id}-${subscriber.connection_id}`
      });
    }
  };

  return (
    <SplitPageLayout
      title={getPageTitle()}
      formComponent={
        <SubscriberForm
          onSubmit={handleEnhancedFormSubmit}
          editingItem={editingItem}
          setEditingItem={setEditingItem}
          loading={loading}
          error={error}
          currentSubmenu={currentSubmenu}
          areas={areas}
          streets={streets}
          onActivateConnection={onActivateConnection}
          onDeactivateConnection={onDeactivateConnection}
          onActivateAccount={onActivateAccount}
          onDeactivateAccount={onDeactivateAccount}
          onSubscriberFound={handleSubscriberFound}
          existingSubscribers={filteredData}
        />
      }
      tableData={filteredData}
      tableColumns={subscriberColumns}
      onEdit={onEdit}
      onDelete={onDelete}
      onRefresh={onRefresh}
      loading={loading}
      error={error}
      searchTerm={searchTerm}
      onSearch={onSearch}
      onClear={onClear}
      exportFileName="subscriber_data"
      idField="account_id"
      scrollToItem={scrollToItem}
      customData={billStatuses}
    />
  );
};

export default SubscriberPage;
