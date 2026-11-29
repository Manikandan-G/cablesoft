# Reports, Print & Exports Guide

CableSoft v3 provides interactive reporting, per-table column visibility, Chrome-style print preview, and native Word/CSV/PDF exports.

## Available Reports

1. **Billing Reports** (`src/pages/reports/BillingReports.js`)
   - Filter by date range, Area, Street, Subscriber Code, and status (`All`, `Paid`, `Pending`, `Overdue`).
   - Summary KPI cards respect all active filters.
   - Supports **CSV**, **Word (`.docx`)**, **PDF**, and **Collection Receipts** (2×4 grid per A4 page, filtered strictly to unpaid bills).
2. **Payment Reports** (`src/pages/reports/PaymentReports.js`)
   - Three views: **All Payments**, **Daily Collections** (including Cash, UPI, Online, Cheque, and Other columns summing to Total), and **Payment Methods** (sized by revenue share %).
   - Filter by date range, Area, Street, Subscriber Code, and payment method.
3. **Connection Activity** (`src/pages/reports/ConnectionReports.js`)
   - Tracks all service activations and deactivations with timestamps, reasons, and operator info.
4. **Subscriber Timeline** (`src/pages/reports/SubscriberReports.js`)
   - Complete chronological history for a subscriber (Account Created, Bills Generated, Payments Received, Connection Changes).

## Column Visibility & Filtered Exports

Every table in the app includes a **Columns (`X/Y`)** picker (`src/components/common/ColumnVisibilityDropdown.js`):
- Subscribers (`DataTable`)
- Billing Reports, Payment Reports, Connection Activity Reports
- Billing History, Payment History, and Bulk Billing Preview

When columns are hidden:
- **Print Preview**, **Word (`.docx`)**, **PDF**, and **CSV** exports automatically include **only the visible columns**.
- The **Bamini** Tamil font is dynamically applied to the `Subscriber Name` column regardless of its position.

## Chrome-Style Print Preview

`src/components/common/PrintPreview.js` + `electron/main.js` (`app-print-html`) provide:
- **Destination**: Any installed OS printer, System Print Dialog, or **Save as PDF**.
- **Pages / Page Range**: `All`, **Page range (`From – To`)**, `Current page`, `Odd pages only`, `Even pages only`, or `Custom` (e.g. `1-3, 5, 8-10`).
- **Layout & Paper**: Portrait/Landscape, `A4`, `Letter`, `Legal`, `A5`, `A3`, Copies, Color/B&W.
- **More Settings**: Rows per page, Margins (`Default`, `Minimum`, `None`, `Custom`), Scale (`50%–200%`), Headers & Footers, and Background Graphics.
- **Offline Tamil Font Embedding**: `electron/main.js` embeds `BAPC.TTF` as base64 into the hidden print window so Tamil subscriber names always render crisply in PDFs and physical prints.

## Native Word (`.docx`) Export

`src/utils/wordExport.js` generates standards-compliant OpenXML `.docx` files using the `docx` library (no HTML-renamed-as-`.doc` warnings in Microsoft Word or LibreOffice), with automatic `Bamini` font styling for Tamil subscriber names and right-aligned currency columns.
