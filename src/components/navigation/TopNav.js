import React, { useState, useRef, useEffect } from "react";
import ThemeToggle from "../ui/ThemeToggle";

const TOP_TABS = [
  { id: "home", label: "Dashboard", tooltip: "View monthly overview, KPIs, and quick actions" },
  { id: "subscriber", label: "Subscribers", defaultSubmenu: "add", tooltip: "Add, edit, activate, or deactivate subscriber accounts" },
  { id: "billing", label: "Billing", tooltip: "Generate single or bulk monthly invoices and view bill history" },
  { id: "payments", label: "Payments", tooltip: "Record subscriber payments and review receipt history" },
  { id: "reports", label: "Reports", defaultSubmenu: "billing", tooltip: "View and export billing, payment, connection, and timeline reports" },
  { id: "help", label: "Help", tooltip: "Open built-in user guide and post-migration checklist" },
];

const TopNav = ({
  currentPage,
  onNavigate,
  onToggleSidebar,
  sidebarCollapsed,
  appVersion,
  isElectron,
  onOpenMigrate,
  onOpenBackup,
}) => {
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const createMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target)) {
        setShowCreateMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleQuickCreate = (page, submenu) => {
    setShowCreateMenu(false);
    onNavigate?.(page, submenu);
  };

  return (
    <header className="ads-topbar px-2.5 sm:px-5" style={{ minHeight: "54px" }}>
      {/* Left: Sidebar Toggle + Geometric Atlassian-style Brand Lockup */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="ads-btn ads-btn-subtle p-1.5 flex-shrink-0"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg className="w-5 h-5 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("home", "")}
          data-tooltip="Go to CableSoft Dashboard"
          className="flex items-center gap-2 py-1 rounded transition-opacity hover:opacity-85 min-w-0"
        >
          {/* Vibrant 4-shape geometric mark inspired by Atlassian Design */}
          <svg className="hidden sm:block h-5 w-auto flex-shrink-0" viewBox="0 0 88 20" fill="none" aria-hidden="true">
            <path d="M10 2L18 18H2L10 2Z" fill="var(--ads-blue)" />
            <rect x="24" y="3" width="14" height="14" rx="3" fill="var(--ads-lime)" />
            <circle cx="52" cy="10" r="7.5" fill="var(--ads-purple)" />
            <path d="M74 2L82 10L74 18L66 10L74 2Z" fill="var(--ads-amber)" />
          </svg>
          <span
            className="font-semibold text-[15px] tracking-tight truncate"
            style={{ color: "var(--ds-text)" }}
          >
            CableSoft
          </span>
        </button>
      </div>

      {/* Right: Clean Underline Tabs + Create + Theme Pill (matching atlassian.design) */}
      <div className="flex items-center gap-2 sm:gap-3 lg:gap-5 flex-shrink-0">
        <nav className="hidden lg:flex items-center gap-4 xl:gap-5">
          {TOP_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-tooltip={tab.tooltip}
              onClick={() => onNavigate?.(tab.id, tab.defaultSubmenu ?? "")}
              className={`ads-top-tab ${currentPage === tab.id ? "active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Quick Create */}
          <div className="relative" ref={createMenuRef}>
            <button
              type="button"
              data-tooltip="Quickly create a subscriber, invoice, or payment"
              onClick={() => setShowCreateMenu((v) => !v)}
              className="ads-btn ads-btn-primary"
              style={{ borderRadius: "8px", padding: "5px 10px", fontSize: "13px" }}
            >
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Create</span>
            </button>

            {showCreateMenu && (
              <div
                className="absolute right-0 mt-2 w-56 rounded-xl py-1.5 z-40"
                style={{
                  backgroundColor: "var(--ds-surface-overlay)",
                  border: "1px solid var(--ds-border)",
                  boxShadow: "var(--ds-shadow-overlay)",
                }}
              >
                <div
                  className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "var(--ds-text-subtlest)" }}
                >
                  Quick Create
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickCreate("subscriber", "add")}
                  className="w-full text-left px-3.5 py-2 text-sm flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: "var(--ds-text)" }}
                >
                  <span>New Subscriber</span>
                  <span className="ads-lozenge ads-lozenge-info">Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCreate("billing", "")}
                  className="w-full text-left px-3.5 py-2 text-sm flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: "var(--ds-text)" }}
                >
                  <span>Generate Bill</span>
                  <span className="ads-lozenge ads-lozenge-purple">Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCreate("payments", "")}
                  className="w-full text-left px-3.5 py-2 text-sm flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: "var(--ds-text)" }}
                >
                  <span>Record Payment</span>
                  <span className="ads-lozenge ads-lozenge-success">Receipt</span>
                </button>
              </div>
            )}
          </div>

          {/* Portable Backup & Restore (PC <-> Android) */}
          {onOpenBackup && (
            <button
              type="button"
              onClick={onOpenBackup}
              data-tooltip="Export or restore portable JSON database backup (PC & Android)"
              className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
              style={{ borderRadius: "8px", padding: "5px 10px" }}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              <span className="hidden lg:inline">Backup</span>
            </button>
          )}

          {/* Built-in MongoDB -> SQLite Migration button */}
          {isElectron && onOpenMigrate && (
            <button
              type="button"
              onClick={onOpenMigrate}
              data-tooltip="Migrate legacy subscribers from MongoDB into your local SQLite database"
              className="ads-btn ads-btn-default text-xs flex items-center gap-1.5"
              style={{ borderRadius: "8px", padding: "5px 10px" }}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
              </svg>
              <span className="hidden lg:inline">Migrate DB</span>
            </button>
          )}

          {/* Atlassian-style "◐ Theme" pill button */}
          <ThemeToggle />

          {isElectron && (
            <div className="hidden xl:flex">
              <button
                type="button"
                onClick={() => window.electronAPI?.updater?.checkForUpdates(true)}
                className="inline-flex items-center gap-1.5 ads-lozenge ads-lozenge-neutral ads-tabular transition-opacity hover:opacity-80 cursor-pointer"
                title={`CableSoft v${appVersion || "3.0.5"} — Click to check for updates`}
              >
                <span>v{appVersion || "3.0.5"}</span>
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopNav;
