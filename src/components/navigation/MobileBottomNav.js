import React from "react";
import Icon from "../common/Icon";

const MOBILE_TABS = [
  {
    id: "home",
    label: "Home",
    defaultSubmenu: "",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    id: "subscriber",
    label: "Subscribers",
    defaultSubmenu: "add",
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  },
  {
    id: "billing",
    label: "Billing",
    defaultSubmenu: "",
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
  {
    id: "payments",
    label: "Payments",
    defaultSubmenu: "",
    icon: "M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z",
  },
  {
    id: "reports",
    label: "Reports",
    defaultSubmenu: "subscriber-report",
    icon: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
];

const MobileBottomNav = ({ currentPage, onNavigate }) => {
  return (
    <nav className="ads-bottom-nav md:hidden" aria-label="Primary mobile navigation">
      {MOBILE_TABS.map((tab) => {
        const isActive = currentPage === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate?.(tab.id, tab.defaultSubmenu)}
            className={`ads-bottom-nav-item ${isActive ? "active" : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon path={tab.icon} className="w-5 h-5" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default MobileBottomNav;
