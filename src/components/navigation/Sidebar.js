import React, { useState, useEffect } from "react";
import Icon from "../common/Icon";
import pkg from "../../../package.json";

const navigationItems = [
  {
    id: "home",
    name: "Dashboard",
    tooltip: "Overview of subscribers, monthly billing, and daily collections",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    id: "subscriber",
    name: "Subscribers",
    tooltip: "Manage subscriber accounts, plans, and connections",
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
    submenus: [
      { id: "add", name: "Add Subscriber", tooltip: "Register a new cable TV subscriber" },
      { id: "edit", name: "Manage Subscribers", tooltip: "Edit subscriber details or toggle connection state" },
      { id: "deactivated", name: "Deactivated", tooltip: "View and reactivate deactivated subscriber accounts" },
    ],
  },
  {
    id: "billing",
    name: "Billing",
    tooltip: "Generate single or bulk invoices and inspect billing history",
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
  {
    id: "payments",
    name: "Payments",
    tooltip: "Process subscriber payments and view payment receipts",
    icon: "M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z",
  },
  {
    id: "reports",
    name: "Reports",
    tooltip: "Generate, print, and export analytical reports",
    icon: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    submenus: [
      { id: "subscriber-report", name: "Subscriber Report", tooltip: "Filter subscribers by area, street, prepaid/postpaid, active/inactive and print with totals" },
      { id: "subscribers", name: "Subscriber Timeline", tooltip: "Inspect a subscriber's full chronological history" },
      { id: "billing", name: "Billing Reports", tooltip: "Filter and export generated bills and collection receipts" },
      { id: "connections", name: "Connection Activity", tooltip: "Review service activations and deactivations" },
      { id: "payments", name: "Payment Reports", tooltip: "Analyze daily collections and payment method breakdown" },
    ],
  },
  {
    id: "help",
    name: "Help & Docs",
    tooltip: "Built-in user guide, post-migration checklist, and tips",
    icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
  },
];

const Sidebar = ({
  currentPage,
  setCurrentPage,
  currentSubmenu,
  setCurrentSubmenu,
  sidebarCollapsed,
  setSidebarCollapsed,
}) => {
  const [expandedMenus, setExpandedMenus] = useState(["subscriber", "reports"]);

  useEffect(() => {
    const activeItem = navigationItems.find((n) => n.id === currentPage);
    if (activeItem?.submenus) {
      setExpandedMenus((prev) =>
        prev.includes(currentPage) ? prev : [...prev, currentPage]
      );
    }
  }, [currentPage]);

  const handlePageClick = (item) => {
    if (item.submenus) {
      if (sidebarCollapsed) {
        setSidebarCollapsed(false);
      }
      const isAlreadyOpen = expandedMenus.includes(item.id);
      if (currentPage === item.id) {
        setExpandedMenus((prev) =>
          isAlreadyOpen ? prev.filter((id) => id !== item.id) : [...prev, item.id]
        );
      } else {
        setCurrentPage(item.id);
        if (!isAlreadyOpen) {
          setExpandedMenus((prev) => [...prev, item.id]);
        }
        setCurrentSubmenu(item.submenus[0].id);
      }
    } else {
      setCurrentPage(item.id);
      setCurrentSubmenu("");
      if (typeof window !== "undefined" && window.innerWidth < 768) {
        setSidebarCollapsed(true);
      }
    }
  };

  const handleSubmenuClick = (pageId, submenuId) => {
    setCurrentPage(pageId);
    setCurrentSubmenu(submenuId);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarCollapsed(true);
    }
  };

  return (
    <>
      {/* Mobile slide-over backdrop */}
      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}
      <aside
        className={`ds-sidebar ${
          sidebarCollapsed ? "mobile-collapsed" : "mobile-open"
        }`}
        style={{ width: sidebarCollapsed ? "56px" : "240px" }}
      >
      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {!sidebarCollapsed && (
          <div
            className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--ds-text-subtlest)" }}
          >
            Navigation
          </div>
        )}

        {navigationItems.map((item) => {
          const isActive = currentPage === item.id;
          const isExpanded = expandedMenus.includes(item.id);
          const hasSubmenus = Boolean(item.submenus);

          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => handlePageClick(item)}
                className={`ads-nav-btn ${isActive && !hasSubmenus ? "active" : ""}`}
                style={{
                  justifyContent: sidebarCollapsed ? "center" : "space-between",
                  padding: sidebarCollapsed ? "8px" : "7px 12px",
                  color: isActive ? "var(--ds-text-selected)" : undefined,
                  backgroundColor:
                    isActive && hasSubmenus && sidebarCollapsed
                      ? "var(--ds-background-selected)"
                      : undefined,
                }}
                data-tooltip={item.tooltip}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon path={item.icon} className="w-[18px] h-[18px] flex-shrink-0" />
                  {!sidebarCollapsed && (
                    <span className="truncate">{item.name}</span>
                  )}
                </span>
                {!sidebarCollapsed && hasSubmenus && (
                  <svg
                    className={`w-3.5 h-3.5 flex-shrink-0 transition-transform duration-150 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                )}
              </button>

              {!sidebarCollapsed && hasSubmenus && isExpanded && (
                <div
                  className="mt-0.5 ml-4 pl-2.5 space-y-0.5"
                  style={{ borderLeft: "1px solid var(--ds-border)" }}
                >
                  {item.submenus.map((sub) => {
                    const isSubActive = isActive && currentSubmenu === sub.id;
                    return (
                      <button
                        type="button"
                        key={sub.id}
                        data-tooltip={sub.tooltip}
                        onClick={() => handleSubmenuClick(item.id, sub.id)}
                        className={`ads-nav-btn ${isSubActive ? "active" : ""}`}
                        style={{
                          padding: "6px 10px",
                          fontSize: "13px",
                        }}
                      >
                        <span className="truncate">{sub.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* App Version & Manual Update Check Footer (Desktop & Mobile) */}
      {!sidebarCollapsed && (
        <div
          className="px-3 py-2.5 flex items-center justify-between gap-2 flex-shrink-0"
          style={{ borderTop: "1px solid var(--ds-border)" }}
        >
          <span
            className="text-[11px] font-medium ads-tabular"
            style={{ color: "var(--ds-text-subtlest)" }}
          >
            v{pkg.version || "3.0.5"}
          </span>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) {
                setSidebarCollapsed(true);
              }
              if (window.electronAPI?.updater?.checkForUpdates) {
                window.electronAPI.updater.checkForUpdates(true);
              } else {
                window.dispatchEvent(new CustomEvent("cablesoft:check-mobile-update"));
              }
            }}
            className="ads-btn ads-btn-subtle text-xs py-1 px-2"
            style={{ color: "var(--ds-text-brand)" }}
          >
            Check for updates
          </button>
        </div>
      )}
    </aside>
    </>
  );
};

export default Sidebar;
