import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { useDatabase, useAppInfo } from "./hooks/useDatabase";
import Sidebar from "./components/navigation/Sidebar";
import TopNav from "./components/navigation/TopNav";
import MobileBottomNav from "./components/navigation/MobileBottomNav";
import UpdateBanner from "./components/common/UpdateBanner";
import GlobalTooltip from "./components/common/GlobalTooltip";
import MigrationModal from "./components/common/MigrationModal";
import BackupRestoreModal from "./components/common/BackupRestoreModal";
import { ToastProvider } from "./components/common/Toast";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./styles/App.css";

// Route-level code splitting so heavy pages (ReportsPage, DataTable) load on demand
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const BillingPage = lazy(() => import("./pages/BillingPage"));
const SubscriberPage = lazy(() => import("./pages/SubscribersPage"));
const PaymentsPage = lazy(() => import("./pages/PaymentsPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const HelpDocsPage = lazy(() => import("./pages/HelpDocsPage"));

// Static lookup tables hoisted outside render
const MOCK_AREAS = [
  { id: 1, name: "V.O.C NAGAR" },
  { id: 2, name: "VILANTHANKAL ROAD" },
];

const MOCK_STREETS = [
  { id: 1, name: "1 STREET" },
  { id: 2, name: "2 STREET" },
  { id: 3, name: "3 STREET" },
  { id: 4, name: "4 STREET" },
  { id: 5, name: "5 STREET" },
  { id: 6, name: "6 STREET" },
  { id: 7, name: "7 STREET" },
  { id: 8, name: "8 STREET" },
  { id: 9, name: "9 STREET" },
  { id: 10, name: "10 STREET" },
  { id: 11, name: "11 STREET" },
  { id: 12, name: "12 STREET" },
  { id: 13, name: "13 STREET" },
];

const PageFallback = () => (
  <div className="h-full flex items-center justify-center" style={{ backgroundColor: "var(--ds-surface-sunken)" }}>
    <div className="text-center">
      <div
        className="animate-spin rounded-full h-8 w-8 border-2 border-t-transparent mx-auto"
        style={{ borderColor: "var(--ds-background-brand-bold)", borderTopColor: "transparent" }}
      />
      <p className="mt-3 text-xs font-medium" style={{ color: "var(--ds-text-subtlest)" }}>
        Loading view...
      </p>
    </div>
  </div>
);

function App() {
  const {
    items,
    loading,
    error,
    searchTerm,
    loadItems,
    searchItems,
    createItem,
    updateItem,
    deleteItem,
    clearError,
    clearSearch,
    loadSubscribers,
    isSearching,
    updateAccountState,
    updateConnectionState,
  } = useDatabase();

  const { appVersion, isElectron } = useAppInfo();

  const [currentPage, setCurrentPage] = useState("home");
  const [currentSubmenu, setCurrentSubmenu] = useState("add");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1280
  );
  const [showMigrateModal, setShowMigrateModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);

  // Auto-adapt sidebar when resizing across laptop/desktop breakpoints
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarCollapsed(true);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const [editingItem, setEditingItem] = useState(null);

  useEffect(() => {
    if (currentPage === "subscriber") {
      switch (currentSubmenu) {
        case "deactivated":
          loadSubscribers(0);
          break;
        case "edit":
        case "add":
        default:
          loadSubscribers(1);
          break;
      }
    }
  }, [currentSubmenu, currentPage, loadSubscribers]);

  const handleNavigate = useCallback((page, submenu) => {
    setCurrentPage(page);
    if (submenu) setCurrentSubmenu(submenu);
  }, []);

  const handleSearch = useCallback(
    async (term) => {
      try {
        if (term.trim() === "") {
          await loadItems();
        } else {
          await searchItems(term);
        }
      } catch (err) {
        console.error("Search error:", err);
      }
    },
    [loadItems, searchItems]
  );

  const handleClearSearch = useCallback(async () => {
    try {
      await clearSearch();
    } catch (err) {
      console.error("Clear search error:", err);
    }
  }, [clearSearch]);

  const handleEditItem = useCallback((item) => {
    setEditingItem(item);
  }, []);

  const handleDeleteItem = useCallback(
    async (id) => {
      try {
        if (currentPage === "subscriber") {
          return await updateAccountState(id, 0);
        }
        return await deleteItem(id);
      } catch (err) {
        console.error("Delete item error:", err);
        throw err;
      }
    },
    [currentPage, updateAccountState, deleteItem]
  );

  const handleRefresh = useCallback(async () => {
    try {
      if (isSearching) {
        await searchItems(searchTerm);
      } else if (currentPage === "subscriber") {
        await loadSubscribers(currentSubmenu === "deactivated" ? 0 : 1);
      } else {
        await loadSubscribers();
      }
    } catch (err) {
      console.error("Refresh error:", err);
    }
  }, [isSearching, searchItems, searchTerm, currentPage, currentSubmenu, loadSubscribers]);

  const handleFormSubmit = useCallback(
    async (itemData) => {
      try {
        if (editingItem || itemData.account_id) {
          const idToUse =
            editingItem?.account_id || editingItem?.id || itemData.account_id;
          const result = await updateItem(idToUse, itemData);
          if (result.success) {
            setEditingItem(null);
          }
          return result;
        }
        return await createItem(itemData);
      } catch (err) {
        console.error("Form submission error:", err);
        throw err;
      }
    },
    [editingItem, updateItem, createItem]
  );

  const handleActivateConnection = useCallback(
    async (item) => {
      try {
        const result = await updateConnectionState(item.account_id, 1);
        if (!result.success) {
          console.error("Failed to activate connection:", result.error);
        }
      } catch (err) {
        console.error("Activate connection error:", err);
      }
    },
    [updateConnectionState]
  );

  const handleDeactivateConnection = useCallback(
    async (item) => {
      try {
        const result = await updateConnectionState(item.account_id, 0);
        if (!result.success) {
          console.error("Failed to deactivate connection:", result.error);
        }
      } catch (err) {
        console.error("Deactivate connection error:", err);
      }
    },
    [updateConnectionState]
  );

  const handleActivateAccount = useCallback(
    async (item) => {
      try {
        await updateAccountState(item.account_id, 1);
      } catch (err) {
        console.error("Activate account error:", err);
      }
    },
    [updateAccountState]
  );

  const handleDeactivateAccount = useCallback(
    async (item) => {
      try {
        await updateAccountState(item.account_id, 0);
      } catch (err) {
        console.error("Deactivate account error:", err);
      }
    },
    [updateAccountState]
  );

  const pageProps = useMemo(
    () => ({
      loading,
      error,
      searchTerm,
      onSearch: handleSearch,
      onClear: handleClearSearch,
      onEdit: handleEditItem,
      onDelete: handleDeleteItem,
      onRefresh: handleRefresh,
      onFormSubmit: handleFormSubmit,
      editingItem,
      setEditingItem,
    }),
    [
      loading,
      error,
      searchTerm,
      handleSearch,
      handleClearSearch,
      handleEditItem,
      handleDeleteItem,
      handleRefresh,
      handleFormSubmit,
      editingItem,
    ]
  );

  const renderPageContent = () => {
    switch (currentPage) {
      case "home":
        return <DashboardPage onNavigate={handleNavigate} />;

      case "billing":
        return <BillingPage />;

      case "payments":
        return <PaymentsPage />;

      case "subscriber":
        return (
          <SubscriberPage
            {...pageProps}
            data={items}
            currentSubmenu={currentSubmenu}
            areas={MOCK_AREAS}
            streets={MOCK_STREETS}
            onActivateConnection={handleActivateConnection}
            onDeactivateConnection={handleDeactivateConnection}
            onActivateAccount={handleActivateAccount}
            onDeactivateAccount={handleDeactivateAccount}
          />
        );

      case "reports":
        return (
          <ReportsPage
            currentSubmenu={currentSubmenu}
            areas={MOCK_AREAS}
            streets={MOCK_STREETS}
          />
        );

      case "help":
        return (
          <HelpDocsPage
            onNavigate={handleNavigate}
            onOpenMigrate={() => setShowMigrateModal(true)}
          />
        );

      default:
        return <DashboardPage onNavigate={handleNavigate} />;
    }
  };

  return (
    <ThemeProvider>
      <ToastProvider>
        <GlobalTooltip />
        <div
          className="h-screen flex flex-col overflow-hidden"
          style={{ backgroundColor: "var(--ds-surface-sunken)", color: "var(--ds-text)" }}
        >
          {/* Atlassian 48px Top Navigation Bar */}
          <TopNav
            currentPage={currentPage}
            onNavigate={handleNavigate}
            onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
            sidebarCollapsed={sidebarCollapsed}
            appVersion={appVersion}
            isElectron={isElectron}
            onOpenMigrate={() => setShowMigrateModal(true)}
            onOpenBackup={() => setShowBackupModal(true)}
          />

          <MigrationModal
            isOpen={showMigrateModal}
            onClose={() => setShowMigrateModal(false)}
            onMigrationComplete={() => {
              handleRefresh();
            }}
          />

          <BackupRestoreModal
            isOpen={showBackupModal}
            onClose={() => setShowBackupModal(false)}
            onRestoreComplete={() => {
              handleRefresh();
            }}
          />

          {/* Workspace Body: Collapsible Left Sidebar + Main Canvas */}
          <div className="flex-1 flex overflow-hidden min-h-0">
            <Sidebar
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              currentSubmenu={currentSubmenu}
              setCurrentSubmenu={setCurrentSubmenu}
              sidebarCollapsed={sidebarCollapsed}
              setSidebarCollapsed={setSidebarCollapsed}
            />

            <div className="flex-1 flex flex-col overflow-hidden min-w-0">
              <UpdateBanner />
              {error && (
                <div className="mx-6 mt-4 flex-shrink-0 ads-banner ads-banner-danger justify-between">
                  <span>{error}</span>
                  <button
                    onClick={clearError}
                    className="ads-btn ads-btn-subtle px-1.5 py-0.5 text-base leading-none"
                    aria-label="Dismiss error"
                  >
                    ×
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-hidden">
                <Suspense fallback={<PageFallback />}>
                  {renderPageContent()}
                </Suspense>
              </div>
            </div>
          </div>

          {/* Mobile Bottom Navigation Bar (< md) */}
          <MobileBottomNav
            currentPage={currentPage}
            onNavigate={handleNavigate}
          />
        </div>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
