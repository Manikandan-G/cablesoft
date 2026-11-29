# CableSoft v3

Desktop Cable TV Subscription, Billing, Payment, and Reporting Management System built with **Electron**, **React**, **Tailwind CSS**, and **SQLite**, styled with the **Atlassian Design System (ADS)**.

## Key Features

- **Modern Atlassian Design System UI**: Light & Dark themes, global dark tooltips, responsive tables, and full **Bamini Tamil font** (`BAPC.TTF`) support for subscriber names across the UI, Print Preview, PDF, and Word exports.
- **Subscriber Management (Prepaid & Postpaid)**:
  - Add, edit, search, activate/deactivate accounts and cable connections.
  - Per-subscriber **Prepaid** (pay upfront, `due_date = bill_date`, 0-day grace) and **Postpaid** (`due_date = bill_date + 30 days`, 7-day grace) billing modes.
  - Separate refundable **Advance / Security Deposit** (`advance_amount`) kept strictly independent of monthly billing/payment balances.
- **Single & Bulk Bill Processing**:
  - Issue single invoices or generate monthly bills in bulk inside a single atomic SQLite transaction with cascading Area/Street/Plan Type filters and duplicate-month protection.
  - Automatic credit application from existing negative `opening_balance`.
- **Payment Processing**:
  - Record partial, full, or advance payments across `cash`, `upi`, `bank_transfer`, `online`, `card`, `cheque`, and `other`.
  - Atomic edit/delete with automatic bill status & balance recalculation.
- **Reports, Column Visibility & Exports**:
  - Billing Reports, Payment Reports (All Payments, Daily Collections, Payment Methods), Connection Activity, and Subscriber Timeline.
  - Show/hide columns on every table — **Print**, **Word (`.docx`)**, **PDF**, and **CSV** exports include only the currently visible columns.
  - Chrome-style **Print Preview** with destination/printer selection, Save as PDF, Page Range (`From – To`, `Odd`, `Even`, `Custom`), margins, paper size, scale, and headers/footers.
- **GitHub Releases Auto-Updater**:
  - Automatic update checks via `electron-updater` + GitHub Actions release pipeline (`.github/workflows/release.yml`), preserving your local SQLite database across upgrades.

## Quick Start

```bash
# Install dependencies
npm install

# Run in development mode (React + Electron)
npm run electron-dev

# Build React production bundle
npm run build

# Package installers locally (without publishing)
npm run dist          # Current OS
npm run dist-all      # Windows + Linux
```

## Project Structure

```text
cablesoftv3/
├── electron/
│   ├── main.js                   # Electron main process & print engine
│   ├── preload.js                # Context-isolated IPC bridge
│   ├── updater.js                # GitHub Releases auto-updater
│   ├── database/db.js            # SQLite schema, migrations & transactions
│   └── handlers/databaseHandlers.js
├── src/
│   ├── pages/                    # Dashboard, Subscribers, Billing, Payments, Reports
│   ├── components/               # Forms, Tables, Navigation, PrintPreview, Tooltips
│   ├── services/databaseService.js
│   └── utils/                    # dateUtils, billStatusUtils, wordExport
├── scripts/migrate.py            # Legacy data migration script
├── .github/workflows/release.yml # CI/CD Windows & Linux release workflow
└── docs/                         # Detailed documentation
```

## Documentation

- [Billing & Payments Guide](docs/billing-and-payments.md) — Single & bulk billing, Prepaid vs. Postpaid rules, balance sign conventions, and payment allocation.
- [Reports, Print & Exports Guide](docs/reports-and-exports.md) — Report views, column visibility, native `.docx` export, collection receipts, and Chrome-style Print Preview.
- [Connection Activity Guide](docs/connection-activity.md) — Activation/deactivation logging and audit queries.
- [Build & Release Guide](docs/build-and-release.md) — Local builds, GitHub Actions CI/CD, and in-app auto-updates.
- [Data Migration Guide](docs/data-migration.md) — Legacy import with `scripts/migrate.py`, validation SQL, and automatic schema migrations.
