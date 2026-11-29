import React, { useState, useMemo } from "react";

const DOC_SECTIONS = [
  {
    id: "getting-started",
    title: "Quick Start & Setup",
    badge: "Start Here",
    badgeClass: "ads-lozenge-info",
    summary: "First-time setup, database location, and navigating CableSoft v3.",
    blocks: [
      {
        heading: "Where Your Data Is Stored",
        items: [
          "CableSoft automatically creates a local SQLite database at <Documents>\\CableSoftDB\\masterdb.db on first launch.",
          "The folder is resolved dynamically for every user's Windows or Linux account — nothing needs to be created manually.",
          "Your database lives outside the installed app folder, so software updates never delete your subscribers, bills, or payments.",
        ],
      },
      {
        heading: "Navigation Overview",
        items: [
          "Dashboard: Live overview of active/inactive connections, monthly billing progress, and today's collections.",
          "Subscribers: Add new accounts, edit details, switch Prepaid/Postpaid, or activate/deactivate connections.",
          "Billing: Switch between Single Invoice and Bulk Billing in the top header.",
          "Payments: Record receipts, apply partial/advance payments, and edit or delete past receipts.",
          "Reports: Filter, print, and export Billing, Payment, Connection Activity, and Subscriber Timeline reports.",
        ],
      },
    ],
    actions: [
      { label: "Open Migrate DB", type: "migrate" },
      { label: "Go to Subscribers", type: "navigate", page: "subscriber", submenu: "add" },
    ],
  },
  {
    id: "post-migration",
    title: "Migrating & Post-Migration Checklist",
    badge: "Important",
    badgeClass: "ads-lozenge-purple",
    summary: "How to import legacy MongoDB data and what to verify immediately afterward.",
    blocks: [
      {
        heading: "Step 1 — Run the Built-In Migrator",
        items: [
          "Click the Migrate DB button in the top navigation bar (no Python installation required).",
          "Verify your MongoDB URI (default: mongodb://localhost:27017/), Database (MasterDB), and Collection (SubscriberTable).",
          "Click Test & Preview first to check how many records will be imported without modifying SQLite.",
          "Click Migrate Now to import all subscribers atomically into <Documents>\\CableSoftDB\\masterdb.db.",
          "Deactivated and re-assigned accounts sharing the same street-connection code are all preserved, while exact duplicates on re-runs are skipped.",
        ],
      },
      {
        heading: "Step 2 — Post-Migration Verification Checklist",
        items: [
          "Check Subscriber Counts: Open Subscribers → Manage Subscribers and verify Active, Inactive, and Deactivated counts match your legacy system.",
          "Check Monthly Plans: Confirm subscribers have a non-zero Subscription Amount before running your first monthly bill.",
          "Check Opening Balances: Positive balance (> 0) = Outstanding Debt (red); Negative balance (< 0) = Account Credit (green); Zero (0) = Settled (green).",
          "Keep Advance Deposit Separate: Advance Amount is strictly a refundable security deposit and is never deducted by bills or payments.",
          "Tag Prepaid Subscribers: All migrated subscribers default to Postpaid. Edit any Prepaid customers and switch their Billing Type to Prepaid.",
          "Run Your First Bulk Bill: Go to Billing → Bulk Billing, filter by Area/Street, review the live totals preview, and generate your first batch.",
        ],
      },
    ],
    actions: [
      { label: "Open Migrate DB", type: "migrate" },
      { label: "Go to Bulk Billing", type: "navigate", page: "billing", submenu: "" },
    ],
  },
  {
    id: "subscribers",
    title: "Subscribers (Prepaid & Postpaid)",
    badge: "Accounts",
    badgeClass: "ads-lozenge-success",
    summary: "Managing subscriber codes, Prepaid vs. Postpaid rules, and connection states.",
    blocks: [
      {
        heading: "Subscriber Code Format",
        items: [
          "Every subscriber is identified by street_id-connection_id (for example, 1-7).",
          "Use the code search bar in Subscribers, Billing, Payments, or Timeline Reports to jump directly to an account.",
        ],
      },
      {
        heading: "Prepaid vs. Postpaid Rules",
        items: [
          "Postpaid (Default): Bills default to a 30-day due date (bill_date + 30 days) with a 7-day grace period before suspension.",
          "Prepaid: Pays upfront — bills are due immediately (due_date = bill_date) with a 0-day grace period and flag for Disconnect immediately if unpaid.",
          "You can filter by All / Postpaid / Prepaid in both the Subscribers page and Bulk Billing.",
        ],
      },
      {
        heading: "Connection vs. Account State",
        items: [
          "Deactivating a Connection temporarily disconnects cable service while keeping the account active (logged automatically in Connection Activity).",
          "Deactivating an Account moves the subscriber to Subscribers → Deactivated (and can be reactivated anytime).",
        ],
      },
    ],
    actions: [
      { label: "Manage Subscribers", type: "navigate", page: "subscriber", submenu: "edit" },
    ],
  },
  {
    id: "billing",
    title: "Single & Bulk Bill Processing",
    badge: "Billing",
    badgeClass: "ads-lozenge-info",
    summary: "How monthly invoices, credit auto-application, and atomic bulk batches work.",
    blocks: [
      {
        heading: "How Bill Math Works",
        items: [
          "Each bill records only that cycle's Subscription Amount (previous balances are never double-counted).",
          "If a subscriber has negative Opening Balance (credit from an earlier overpayment), CableSoft automatically applies that credit toward the new bill and marks it Paid or Partial.",
          "Editing, cancelling, or deleting a bill atomically recalculates the subscriber's Opening Balance and Last Bill Date.",
        ],
      },
      {
        heading: "Bulk Billing Best Practices",
        items: [
          "Open Billing and click Bulk Billing in the top header.",
          "Filter by Area, Street, Connection Status (Connected Only recommended), and Billing Type.",
          "Keep 'Skip already billed in YYYY-MM' checked to prevent accidentally billing the same subscriber twice in one month.",
          "Review Total Cycle Charge, Credit Auto-Applied, and Net Collectible before clicking Confirm & Generate.",
        ],
      },
    ],
    actions: [
      { label: "Open Billing", type: "navigate", page: "billing", submenu: "" },
    ],
  },
  {
    id: "payments",
    title: "Recording & Editing Payments",
    badge: "Collections",
    badgeClass: "ads-lozenge-success",
    summary: "Accepting payments across methods, partial payments, and advance credits.",
    blocks: [
      {
        heading: "Processing Payments",
        items: [
          "Search the subscriber code in Payments, select which open bills to pay, enter the amount, and choose the method (Cash, UPI, Bank Transfer, Online, Card, Cheque, Other).",
          "Overpayments are automatically stored as Remaining Credit (negative Opening Balance) and auto-applied to the next monthly bill.",
          "Editing or deleting a payment atomically reverts old bill allocations, re-allocates chronologically, and updates the subscriber balance.",
        ],
      },
    ],
    actions: [
      { label: "Open Payments", type: "navigate", page: "payments", submenu: "" },
    ],
  },
  {
    id: "reports-print",
    title: "Reports, Column Hiding, Print & Exports",
    badge: "Exports",
    badgeClass: "ads-lozenge-warning",
    summary: "Customizing visible columns, Chrome-style Print Preview, Word (.docx), and CSV.",
    blocks: [
      {
        heading: "Hiding Columns Before Printing or Exporting",
        items: [
          "Every table in the app has a Columns (X/Y) button in its toolbar.",
          "Uncheck any columns you don't need — Print Preview, Word (.docx), PDF, and CSV exports automatically include ONLY the checked columns.",
        ],
      },
      {
        heading: "Chrome-Style Print Preview & Page Ranges",
        items: [
          "Choose any installed OS printer, System Print Dialog, or Save as PDF.",
          "Under Pages, select All, Page range (From – To), Current page, Odd/Even pages, or Custom (e.g. 1-3, 5, 8-10).",
          "Adjust Paper Size, Portrait/Landscape, Rows per page, Margins, Scale, and Color/B&W with a live preview.",
          "Tamil subscriber names (Bamini font) are embedded automatically in both PDFs and native .docx Word documents.",
        ],
      },
    ],
    actions: [
      { label: "Open Billing Reports", type: "navigate", page: "reports", submenu: "billing" },
    ],
  },
  {
    id: "updates-backup",
    title: "Software Updates & Backups",
    badge: "Maintenance",
    badgeClass: "ads-lozenge-neutral",
    summary: "Checking for GitHub updates and safely backing up your SQLite database.",
    blocks: [
      {
        heading: "Automatic Updates",
        items: [
          "Installed desktop builds automatically check GitHub Releases 5 seconds after launch.",
          "You can also click the version badge (e.g., v3.0.1) in the top-right bar anytime to check manually.",
          "When an update is available, click Download Update and then Restart & Install. The old version is cleanly replaced while your database stays untouched.",
        ],
      },
      {
        heading: "Recommended Backup Routine",
        items: [
          "Close CableSoft, then copy <Documents>\\CableSoftDB\\masterdb.db to a USB drive or cloud backup folder weekly.",
          "To restore on a new PC, install CableSoft, copy your backup masterdb.db into <Documents>\\CableSoftDB\\, and launch the app.",
        ],
      },
    ],
    actions: [
      { label: "Check for Updates", type: "check-updates" },
    ],
  },
];

const HelpDocsPage = ({ onNavigate, onOpenMigrate }) => {
  const [activeSectionId, setActiveSectionId] = useState(DOC_SECTIONS[0].id);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DOC_SECTIONS;
    return DOC_SECTIONS.filter(
      (sec) =>
        sec.title.toLowerCase().includes(q) ||
        sec.summary.toLowerCase().includes(q) ||
        sec.blocks.some(
          (b) =>
            b.heading.toLowerCase().includes(q) ||
            b.items.some((item) => item.toLowerCase().includes(q))
        )
    );
  }, [searchQuery]);

  const currentSection =
    filteredSections.find((s) => s.id === activeSectionId) ||
    filteredSections[0] ||
    null;

  const handleAction = (action) => {
    if (action.type === "migrate") {
      onOpenMigrate?.();
    } else if (action.type === "navigate") {
      onNavigate?.(action.page, action.submenu ?? "");
    } else if (action.type === "check-updates") {
      window.electronAPI?.updater?.checkForUpdates(true);
    }
  };

  return (
    <div className="ads-page" style={{ backgroundColor: "var(--ds-surface)" }}>
      {/* Colorful ADS Header */}
      <header
        className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 flex-shrink-0"
        style={{
          background: "var(--ads-rovo-gradient)",
          borderBottom: "1px solid var(--ds-border)",
        }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{
              backgroundColor: "var(--ds-background-selected)",
              color: "var(--ds-text-selected)",
              border: "1px solid var(--ds-border-accent-blue)",
            }}
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--ds-text)" }}>
              Help &amp; User Guide
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtle)" }}>
              Built-in documentation for setup, post-migration checks, billing, printing, and updates
            </p>
          </div>
        </div>

        <div className="w-full sm:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help topics (e.g. migrate, prepaid, print)..."
            className="ads-input"
            data-tooltip="Filter user guide sections by keyword"
          />
        </div>
      </header>

      {/* Split Docs Layout */}
      <main className="flex-1 overflow-y-auto xl:overflow-hidden p-4 sm:p-5 lg:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 xl:h-full">
          {/* Left Topic Index */}
          <aside className="ads-panel xl:col-span-4">
            <div className="ads-panel-header">
              <div>
                <h2 className="ads-panel-title">Topics</h2>
                <p className="ads-panel-subtitle">
                  {filteredSections.length} of {DOC_SECTIONS.length} guides
                </p>
              </div>
            </div>
            <div className="p-3 overflow-y-auto flex-1 space-y-1">
              {filteredSections.map((sec) => {
                const active = currentSection?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSectionId(sec.id)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg transition-colors"
                    style={{
                      backgroundColor: active
                        ? "var(--ds-background-selected)"
                        : "transparent",
                      border: active
                        ? "1px solid var(--ds-border-accent-blue)"
                        : "1px solid transparent",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-sm font-semibold"
                        style={{
                          color: active
                            ? "var(--ds-text-selected)"
                            : "var(--ds-text)",
                        }}
                      >
                        {sec.title}
                      </span>
                      <span className={`ads-lozenge ${sec.badgeClass}`}>
                        {sec.badge}
                      </span>
                    </div>
                    <p
                      className="text-xs mt-1 line-clamp-2"
                      style={{ color: "var(--ds-text-subtlest)" }}
                    >
                      {sec.summary}
                    </p>
                  </button>
                );
              })}

              {filteredSections.length === 0 && (
                <div
                  className="py-10 text-center text-xs"
                  style={{ color: "var(--ds-text-subtlest)" }}
                >
                  No topics match &ldquo;{searchQuery}&rdquo;
                </div>
              )}
            </div>
          </aside>

          {/* Right Article Viewer */}
          <section className="ads-panel xl:col-span-8 min-h-[420px] xl:min-h-0">
            {currentSection ? (
              <>
                <div className="ads-panel-header flex-wrap gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="ads-panel-title">{currentSection.title}</h2>
                      <span className={`ads-lozenge ${currentSection.badgeClass}`}>
                        {currentSection.badge}
                      </span>
                    </div>
                    <p className="ads-panel-subtitle mt-0.5">
                      {currentSection.summary}
                    </p>
                  </div>

                  {currentSection.actions && currentSection.actions.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {currentSection.actions.map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => handleAction(act)}
                          className="ads-btn ads-btn-primary text-xs"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-6 overflow-y-auto flex-1 space-y-5">
                  {currentSection.blocks.map((block) => (
                    <div
                      key={block.heading}
                      className="p-4 rounded-xl space-y-2.5"
                      style={{
                        backgroundColor: "var(--ds-surface-sunken)",
                        border: "1px solid var(--ds-border)",
                      }}
                    >
                      <h3
                        className="text-sm font-bold"
                        style={{ color: "var(--ds-text)" }}
                      >
                        {block.heading}
                      </h3>
                      <ul className="space-y-2">
                        {block.items.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm leading-relaxed"
                            style={{ color: "var(--ds-text-subtle)" }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0"
                              style={{ backgroundColor: "var(--ads-blue)" }}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div
                className="flex-1 flex items-center justify-center text-sm"
                style={{ color: "var(--ds-text-subtlest)" }}
              >
                Select a topic from the left to read the guide.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default HelpDocsPage;
