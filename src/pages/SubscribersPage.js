import React, { useState, useEffect, useMemo } from "react";
import SubscriberForm from "../components/forms/SubscriberForm";
import DataTable from "../components/tables/DataTable";
import BillStatusBadge from "../components/common/BillStatusBadge";
import AdsPageHeader from "../components/ads/AdsPageHeader";
import AdsDrawer from "../components/ads/AdsDrawer";
import { getBulkSubscriberBillStatus } from "../utils/billStatusUtils";

const subscriberColumns = [
  {
    key: "code",
    title: "CODE",
    type: "text",
    defaultSortDirection: "asc",
    width: "90px",
  },
  {
    key: "subscriber_name",
    title: "SUBSCRIBER NAME",
    type: "text",
    customFont: "Bamini",
    fontSize: "17px",
  },
  {
    key: "box_no",
    title: "BOX NO",
    type: "text",
    width: "100px",
  },
  {
    key: "area",
    title: "AREA",
    type: "text",
    width: "150px",
  },
  {
    key: "street",
    title: "STREET", 
    type: "text",
    width: "150px",
  },
  {
    key: "subscription_amount",
    title: "SUBSCRIPTION",
    type: "currency",
    currency: "INR",
    defaultSortDirection: "desc",
    width: "120px",
  },
  {
    key: "opening_balance",
    title: "BALANCE",
    type: "currency",
    currency: "INR", 
    defaultSortDirection: "desc",
    width: "120px",
  },
  {
    key: "billing_type",
    title: "PLAN TYPE",
    type: "custom",
    width: "105px",
    customRender: (item) => {
      const isPrepaid = item.billing_type === "prepaid";
      return (
        <span
          className={`ads-lozenge ${
            isPrepaid ? "ads-lozenge-purple" : "ads-lozenge-info"
          }`}
        >
          {isPrepaid ? "Prepaid" : "Postpaid"}
        </span>
      );
    },
  },
  {
    key: "bill_status",
    title: "STATUS",
    type: "custom",
    width: "100px",
    customRender: (item, billStatuses) => {
      const status = billStatuses?.get(item.account_id);
      return <BillStatusBadge status={status} size="small" />;
    },
  },
];

const SubscribersPage = ({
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
  areas = [],
  streets = [],
  onActivateConnection,
  onDeactivateConnection,
  onActivateAccount,
  onDeactivateAccount,
}) => {
  const [success, setSuccess] = useState(null);
  const [scrollToItem, setScrollToItem] = useState(null);
  const [billStatuses, setBillStatuses] = useState(new Map());
  const [billingTypeFilter, setBillingTypeFilter] = useState("all"); // all | postpaid | prepaid
  const [connectionFilter, setConnectionFilter] = useState("all"); // all | active | inactive
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState(currentSubmenu);

  // Open the slide-over ADS Drawer automatically when an item is selected for editing
  useEffect(() => {
    if (editingItem) {
      setDrawerMode(currentSubmenu === "deactivated" ? "deactivated" : "edit");
      setDrawerOpen(true);
    }
  }, [editingItem, currentSubmenu]);

  // Clear scroll item and sync drawer when submenu changes
  useEffect(() => {
    setScrollToItem(null);
    setDrawerOpen(false);
    setDrawerMode(currentSubmenu);
    if (setEditingItem) {
      setEditingItem(null);
    }
  }, [currentSubmenu, setEditingItem]);

  // Fetch bill statuses when data changes
  useEffect(() => {
    let isMounted = true;
    const fetchBillStatuses = async () => {
      if (!data || data.length === 0) {
        setBillStatuses(new Map());
        return;
      }

      try {
        const statuses = await getBulkSubscriberBillStatus(data);
        if (isMounted) setBillStatuses(statuses);
      } catch (error) {
        console.error('Error fetching bill statuses:', error);
        if (isMounted) setBillStatuses(new Map());
      }
    };

    fetchBillStatuses();
    return () => {
      isMounted = false;
    };
  }, [data]);

  // Memoize filtered data and single-pass connection counters
  const { filteredData, activeConnections, inactiveConnections } = useMemo(() => {
    if (!data) {
      return { filteredData: [], activeConnections: 0, inactiveConnections: 0 };
    }
    let active = 0;
    let inactive = 0;
    const filtered = [];
    for (const item of data) {
      const itemType = item.billing_type || "postpaid";
      if (billingTypeFilter !== "all" && itemType !== billingTypeFilter) {
        continue;
      }
      const enriched = {
        ...item,
        code: `${item.street_id ?? ""}-${item.connection_id ?? ""}`,
      };
      if (item.account_state === 1) {
        if (item.connection_state === 1) active++;
        else if (item.connection_state === 0) inactive++;

        if (currentSubmenu !== "deactivated") {
          if (connectionFilter === "active" && item.connection_state !== 1) continue;
          if (connectionFilter === "inactive" && item.connection_state !== 0) continue;
          filtered.push(enriched);
        }
      } else if (item.account_state === 0 && currentSubmenu === "deactivated") {
        if (connectionFilter === "active" && item.connection_state !== 1) continue;
        if (connectionFilter === "inactive" && item.connection_state !== 0) continue;
        filtered.push(enriched);
      } else if (currentSubmenu !== "add" && currentSubmenu !== "edit" && currentSubmenu !== "deactivated") {
        filtered.push(enriched);
      }
    }
    return { filteredData: filtered, activeConnections: active, inactiveConnections: inactive };
  }, [data, currentSubmenu, billingTypeFilter, connectionFilter]);

  // Get page title and description based on submenu
  const getPageInfo = () => {
    switch (currentSubmenu) {
      case "add":
        return {
          title: "Add New Subscriber",
          description: "Create new subscriber accounts and manage subscriber information"
        };
      case "edit":
        return {
          title: "Edit Subscribers", 
          description: "Modify existing subscriber information and settings"
        };
      case "deactivated":
        return {
          title: "Deactivated Subscribers",
          description: "View and manage deactivated subscriber accounts"
        };
      default:
        return {
          title: "Subscriber Management",
          description: "Manage subscriber accounts and information"
        };
    }
  };

  const pageInfo = getPageInfo();

  const handleFormSubmit = async (itemData) => {
    try {
      const result = await onFormSubmit(itemData);
      if (result && result.success) {
        setSuccess(editingItem ? "Subscriber updated successfully" : "Subscriber added successfully");
        setDrawerOpen(false);
        if (result.data) {
          setScrollToItem({
            account_id: result.data.account_id,
            code: result.data.code || `${result.data.street_id}-${result.data.connection_id}`
          });
        }
      }
      return result;
    } catch (error) {
      console.error("Form submission error:", error);
      throw error;
    }
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    if (editingItem && setEditingItem) {
      setEditingItem(null);
    }
  };

  const handleOpenPrimaryDrawer = () => {
    if (setEditingItem) setEditingItem(null);
    setDrawerMode(
      currentSubmenu === "deactivated"
        ? "deactivated"
        : currentSubmenu === "edit"
        ? "edit"
        : "add"
    );
    setDrawerOpen(true);
  };

  const handleSubscriberFound = (subscriber) => {
    if (subscriber) {
      setScrollToItem({
        account_id: subscriber.account_id,
        code: subscriber.code || `${subscriber.street_id}-${subscriber.connection_id}`
      });
    }
  };

  // Clear messages after some time
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  // Note: error is passed as prop, so we don't manage it locally

  return (
    <div className="ads-page" style={{ backgroundColor: "var(--ds-surface)" }}>
      {/* Official ADS Page Header with Breadcrumbs, Actions & Filter Bar */}
      <AdsPageHeader
        breadcrumbs={[
          { label: "Subscribers" },
          { label: pageInfo.title },
        ]}
        title={pageInfo.title}
        subtitle={pageInfo.description}
        actions={
          <button
            type="button"
            onClick={handleOpenPrimaryDrawer}
            className="ads-btn ads-btn-primary text-xs flex items-center gap-1.5"
          >
            {currentSubmenu === "edit" ? (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            )}
            <span>
              {currentSubmenu === "deactivated"
                ? "Manage Account"
                : currentSubmenu === "edit"
                ? "Edit Subscriber"
                : "New Subscriber"}
            </span>
          </button>
        }
        bottomBar={
          <div className="flex items-center gap-2 flex-wrap">
            <div
              className="inline-flex items-center p-0.5 rounded-md"
              style={{
                backgroundColor: "var(--ds-surface-sunken)",
                border: "1px solid var(--ds-border)",
              }}
            >
              {[
                { id: "all", label: "All", tooltip: "Show both Postpaid and Prepaid subscribers" },
                { id: "postpaid", label: "Postpaid", tooltip: "Show Postpaid subscribers (30-day due + 7-day grace)" },
                { id: "prepaid", label: "Prepaid", tooltip: "Show Prepaid subscribers (pay upfront, 0-day grace)" },
              ].map((tab) => {
                const active = billingTypeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-tooltip={tab.tooltip}
                    onClick={() => setBillingTypeFilter(tab.id)}
                    className="px-2.5 py-1 rounded text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: active
                        ? "var(--ds-background-brand-bold)"
                        : "transparent",
                      color: active
                        ? "var(--ds-text-inverse)"
                        : "var(--ds-text-subtle)",
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setConnectionFilter((prev) => (prev === "active" ? "all" : "active"))
              }
              data-tooltip={
                connectionFilter === "active"
                  ? "Showing Active connections only — click to show all"
                  : "Click to filter Active connections only"
              }
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold ads-tabular transition-all cursor-pointer"
              style={{
                backgroundColor:
                  connectionFilter === "active"
                    ? "var(--ds-background-accent-green-subtler)"
                    : "var(--ds-surface-sunken)",
                color:
                  connectionFilter === "active"
                    ? "var(--ds-text-accent-green)"
                    : "var(--ds-text)",
                border:
                  connectionFilter === "active"
                    ? "1px solid var(--ds-border-accent-green)"
                    : "1px solid var(--ds-border)",
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ads-lime)" }} />
              <span>{activeConnections} Active</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setConnectionFilter((prev) => (prev === "inactive" ? "all" : "inactive"))
              }
              data-tooltip={
                connectionFilter === "inactive"
                  ? "Showing Inactive connections only — click to show all"
                  : "Click to filter Inactive (disconnected) connections only"
              }
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold ads-tabular transition-all cursor-pointer"
              style={{
                backgroundColor:
                  connectionFilter === "inactive"
                    ? "var(--ds-background-accent-orange-subtler)"
                    : "var(--ds-surface-sunken)",
                color:
                  connectionFilter === "inactive"
                    ? "var(--ds-text-accent-orange)"
                    : "var(--ds-text)",
                border:
                  connectionFilter === "inactive"
                    ? "1px solid var(--ds-border-accent-orange)"
                    : "1px solid var(--ds-border)",
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ads-amber)" }} />
              <span>{inactiveConnections} Inactive</span>
            </button>

            <button
              type="button"
              onClick={() => setConnectionFilter("all")}
              data-tooltip="Click to show all connections (clears Active/Inactive filter)"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold ads-tabular transition-all cursor-pointer"
              style={{
                backgroundColor:
                  connectionFilter === "all"
                    ? "var(--ds-background-selected)"
                    : "var(--ds-surface-sunken)",
                color:
                  connectionFilter === "all"
                    ? "var(--ds-text-selected)"
                    : "var(--ds-text)",
                border:
                  connectionFilter === "all"
                    ? "1px solid var(--ds-border-accent-blue)"
                    : "1px solid var(--ds-border)",
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ads-blue)" }} />
              <span>{filteredData?.length || 0} Shown</span>
            </button>
          </div>
        }
      />

      {/* Status Messages */}
      {success && (
        <div className="mx-6 mt-4 ads-banner ads-banner-success flex-shrink-0">
          <svg className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="mx-6 mt-4 ads-banner ads-banner-danger flex-shrink-0">
          <svg className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Full-Width ADS Directory Workspace */}
      <main className="flex-1 overflow-hidden p-3 sm:p-5 lg:p-6">
        <section className="ads-panel h-full">
          <div className="ads-panel-header">
            <div>
              <h2 className="ads-panel-title">Subscriber Directory</h2>
              <p className="ads-panel-subtitle">
                {currentSubmenu === "deactivated"
                  ? "Deactivated subscriber accounts"
                  : "Active subscriber accounts"}
              </p>
            </div>
            <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
              {filteredData?.length || 0} records
            </span>
          </div>
          <div className="flex-1 overflow-hidden">
            <div className="h-full">
              <DataTable
                data={filteredData}
                columns={subscriberColumns}
                title="Subscribers"
                embedded
                onEdit={(item) => {
                  onEdit?.(item);
                  setDrawerMode(currentSubmenu === "deactivated" ? "deactivated" : "edit");
                  setDrawerOpen(true);
                }}
                onDelete={currentSubmenu === "edit" ? onDelete : null}
                onRefresh={onRefresh}
                loading={loading}
                error={error}
                exportFileName="subscribers_data"
                idField="account_id"
                scrollToItem={scrollToItem}
                showActions={true}
                customData={billStatuses}
                getRowStyle={(item) =>
                  item.connection_state === 0
                    ? {
                        backgroundColor:
                          "var(--ds-background-accent-orange-subtler)",
                        boxShadow: "inset 3px 0 0 var(--ads-amber)",
                      }
                    : null
                }
              />
            </div>
          </div>
        </section>
      </main>

      {/* Official ADS Right Slide-Over Drawer for Add / Edit Subscriber */}
      <AdsDrawer
        isOpen={drawerOpen}
        onClose={handleCloseDrawer}
        title={
          editingItem || drawerMode === "edit"
            ? "Edit Subscriber"
            : drawerMode === "deactivated"
            ? "Manage Deactivated Account"
            : "New Subscriber"
        }
        subtitle={
          editingItem
            ? `Updating ${editingItem.street_id}-${editingItem.connection_id}`
            : drawerMode === "edit"
            ? "Enter subscriber code to load and edit details"
            : drawerMode === "deactivated"
            ? "Enter subscriber code to manage or reactivate a deactivated account"
            : "Enter account details to register a new subscriber"
        }
        badge={
          <span className="ads-lozenge ads-lozenge-info">
            {editingItem || drawerMode === "edit"
              ? "Edit"
              : drawerMode === "deactivated"
              ? "Archive"
              : "Create"}
          </span>
        }
      >
        <SubscriberForm
          onSubmit={handleFormSubmit}
          onCancel={handleCloseDrawer}
          editingItem={editingItem}
          setEditingItem={setEditingItem}
          loading={loading}
          error={error}
          currentSubmenu={drawerMode}
          areas={areas}
          streets={streets}
          existingSubscribers={data}
          onSubscriberFound={handleSubscriberFound}
          onActivateConnection={onActivateConnection}
          onDeactivateConnection={onDeactivateConnection}
          onActivateAccount={onActivateAccount}
          onDeactivateAccount={onDeactivateAccount}
        />
      </AdsDrawer>
    </div>
  );
};

export default SubscribersPage;