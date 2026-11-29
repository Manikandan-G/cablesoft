import React, { useState, useEffect, useMemo, useCallback } from "react";
import { registerPlugin } from "@capacitor/core";
import { isMobileNative } from "../../utils/mobileShare";

const DirectDb = registerPlugin("DirectDb");

const NUMBER_FORMATTER = new Intl.NumberFormat("en-IN");
const currencyFormatters = new Map();
const getCurrencyFormatter = (currency = "INR") => {
  if (!currencyFormatters.has(currency)) {
    currencyFormatters.set(
      currency,
      new Intl.NumberFormat("en-IN", { style: "currency", currency })
    );
  }
  return currencyFormatters.get(currency);
};

// Paper dimensions in mm (portrait)
const PAPER_SIZES = {
  A4: { label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  Letter: { label: "Letter (8.5 × 11 in)", widthMm: 215.9, heightMm: 279.4 },
  Legal: { label: "Legal (8.5 × 14 in)", widthMm: 215.9, heightMm: 355.6 },
  A5: { label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
  A3: { label: "A3 (297 × 420 mm)", widthMm: 297, heightMm: 420 },
};

const MARGIN_PRESETS = {
  default: { top: 10, right: 10, bottom: 10, left: 10 },
  minimum: { top: 5, right: 5, bottom: 5, left: 5 },
  none: { top: 0, right: 0, bottom: 0, left: 0 },
};

// Parse custom page ranges like "1-3, 5, 8-10" -> sorted unique 1-based page numbers
function parseCustomPageRange(rangeStr, totalPages) {
  if (!rangeStr || !rangeStr.trim()) {
    return { valid: false, pages: [], error: "Enter page numbers or ranges (e.g. 1-3, 5)" };
  }
  const pageSet = new Set();
  const parts = rangeStr.split(",");
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p < 1 || p > totalPages) {
        return { valid: false, pages: [], error: `Page ${p} is out of range (1–${totalPages})` };
      }
      pageSet.add(p);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [startStr, endStr] = part.split("-");
      const start = parseInt(startStr.trim(), 10);
      const end = parseInt(endStr.trim(), 10);
      if (start < 1 || end > totalPages || start > end) {
        return { valid: false, pages: [], error: `Invalid range "${part}" (valid: 1–${totalPages})` };
      }
      for (let i = start; i <= end; i++) pageSet.add(i);
    } else {
      return { valid: false, pages: [], error: `Invalid syntax "${part}" (use e.g. 1-3, 5)` };
    }
  }
  if (pageSet.size === 0) {
    return { valid: false, pages: [], error: "No valid pages selected" };
  }
  return { valid: true, pages: Array.from(pageSet).sort((a, b) => a - b), error: null };
}

const escapeHtml = (val) =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const PrintPreview = ({
  items = [],
  columns = [],
  title = "Data Report",
  onClose,
  onPrint,
  itemsPerPage: initialItemsPerPage = 20,
  footerRow = null,
  customSummary = null,
}) => {
  // Chrome-style print settings state
  const [printers, setPrinters] = useState([]);
  const [destination, setDestination] = useState("save-as-pdf");
  const [pagesMode, setPagesMode] = useState("all"); // all | range | current | odd | even | custom
  const [rangeFrom, setRangeFrom] = useState(1);
  const [rangeTo, setRangeTo] = useState(1);
  const [customRange, setCustomRange] = useState("");
  const [copies, setCopies] = useState(1);
  const [layout, setLayout] = useState("portrait"); // portrait | landscape
  const [colorMode, setColorMode] = useState("color"); // color | bw
  const [showMoreSettings, setShowMoreSettings] = useState(true);
  const [paperSize, setPaperSize] = useState("A4");
  const [rowsPerPage, setRowsPerPage] = useState(initialItemsPerPage);
  const [marginsType, setMarginsType] = useState("default"); // default | none | minimum | custom
  const [customMargins, setCustomMargins] = useState({ top: 10, right: 10, bottom: 10, left: 10 });
  const [scaleMode, setScaleMode] = useState("default"); // default | custom
  const [customScale, setCustomScale] = useState(100);
  const [showHeadersFooters, setShowHeadersFooters] = useState(true);
  const [backgroundGraphics, setBackgroundGraphics] = useState(true);

  // Preview UI state
  const [currentPage, setCurrentPage] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(
    () => (typeof window !== "undefined" && window.innerWidth < 768 ? 42 : 85)
  );
  const [mobileTab, setMobileTab] = useState("preview"); // preview | settings (used on < md)
  const [printing, setPrinting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const isElectronPrint =
    typeof window !== "undefined" && Boolean(window.electronAPI?.printHTML);

  // Load OS printers in Electron
  useEffect(() => {
    let mounted = true;
    const loadPrinters = async () => {
      if (window.electronAPI?.getPrinters) {
        try {
          const res = await window.electronAPI.getPrinters();
          if (mounted && res?.success && Array.isArray(res.data)) {
            setPrinters(res.data);
            const defaultPrinter = res.data.find((p) => p.isDefault);
            if (defaultPrinter) {
              setDestination(`printer:${defaultPrinter.name}`);
            }
          }
        } catch (err) {
          console.error("Failed to fetch printers:", err);
        }
      }
    };
    loadPrinters();
    return () => {
      mounted = false;
    };
  }, []);

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Paginate all items
  const allPages = useMemo(() => {
    const groups = [];
    const step = Math.max(1, Number(rowsPerPage) || 20);
    for (let i = 0; i < items.length; i += step) {
      groups.push(items.slice(i, i + step));
    }
    return groups;
  }, [items, rowsPerPage]);

  const totalPages = allPages.length;

  useEffect(() => {
    setCurrentPage((prev) => Math.min(Math.max(1, prev), Math.max(1, totalPages)));
    setRangeFrom((prev) => Math.min(Math.max(1, prev), Math.max(1, totalPages)));
    setRangeTo((prev) => (prev <= 1 && totalPages > 1 ? totalPages : Math.min(Math.max(1, prev), Math.max(1, totalPages))));
  }, [totalPages]);

  // Resolve selected page numbers based on pagesMode
  const selectedPageInfo = useMemo(() => {
    if (totalPages === 0) return { valid: false, pages: [], error: null };
    switch (pagesMode) {
      case "range": {
        const from = parseInt(rangeFrom, 10);
        const to = parseInt(rangeTo, 10);
        if (!Number.isInteger(from) || !Number.isInteger(to)) {
          return { valid: false, pages: [], error: `Enter valid start and end pages (1–${totalPages})` };
        }
        if (from < 1 || to > totalPages || from > to) {
          return {
            valid: false,
            pages: [],
            error: `Invalid range: From (${from}) must be ≤ To (${to}) within 1–${totalPages}`,
          };
        }
        const pages = [];
        for (let i = from; i <= to; i++) pages.push(i);
        return { valid: true, pages, error: null };
      }
      case "current":
        return { valid: true, pages: [currentPage], error: null };
      case "odd": {
        const odd = [];
        for (let i = 1; i <= totalPages; i += 2) odd.push(i);
        return { valid: odd.length > 0, pages: odd, error: odd.length ? null : "No odd pages" };
      }
      case "even": {
        const even = [];
        for (let i = 2; i <= totalPages; i += 2) even.push(i);
        return {
          valid: even.length > 0,
          pages: even,
          error: even.length ? null : "Document has only 1 page (no even pages)",
        };
      }
      case "custom":
        return parseCustomPageRange(customRange, totalPages);
      case "all":
      default: {
        const all = [];
        for (let i = 1; i <= totalPages; i++) all.push(i);
        return { valid: true, pages: all, error: null };
      }
    }
  }, [pagesMode, rangeFrom, rangeTo, currentPage, customRange, totalPages]);

  // Auto-jump preview to first selected page if current preview page is outside selection
  useEffect(() => {
    if (
      selectedPageInfo.valid &&
      selectedPageInfo.pages.length > 0 &&
      !selectedPageInfo.pages.includes(currentPage)
    ) {
      setCurrentPage(selectedPageInfo.pages[0]);
    }
  }, [selectedPageInfo, currentPage]);

  const activeMargins = useMemo(() => {
    if (marginsType === "custom") return customMargins;
    return MARGIN_PRESETS[marginsType] || MARGIN_PRESETS.default;
  }, [marginsType, customMargins]);

  const effectiveScale = scaleMode === "custom" ? Math.min(200, Math.max(50, Number(customScale) || 100)) : 100;

  // Formatters
  const formatCellValue = useCallback((value, column) => {
    if (value === null || value === undefined || value === "") {
      return column.defaultValue || "-";
    }
    switch (column.type) {
      case "currency":
        return getCurrencyFormatter(column.currency || "INR").format(Number(value) || 0);
      case "number":
        return NUMBER_FORMATTER.format(Number(value) || 0);
      case "date":
        return new Date(value).toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric",
          ...(column.includeTime && { hour: "2-digit", minute: "2-digit" }),
        });
      case "percentage":
        return `${(Number(value) * 100).toFixed(1)}%`;
      case "boolean":
        return value ? column.trueText || "Yes" : column.falseText || "No";
      default:
        return String(value);
    }
  }, []);

  const renderCellText = useCallback(
    (item, column) => {
      const value = item[column.key];
      if (column.type === "text-with-subtitle") {
        const subtitle = item[column.subtitleKey];
        return subtitle ? `${value} (${subtitle})` : value || "-";
      }
      if (column.type === "image") return value ? "Image" : "No Image";
      return formatCellValue(value, column);
    },
    [formatCellValue]
  );

  // Summary data (totals/averages)
  const summaryData = useMemo(() => {
    const summary = {};
    columns.forEach((column) => {
      if (column.type === "currency" && column.showTotal) {
        const total = items.reduce((sum, item) => sum + (parseFloat(item[column.key]) || 0), 0);
        summary[`total_${column.key}`] = {
          label: `Total ${column.title}`,
          value: formatCellValue(total, column),
        };
      }
      if (column.type === "number" && column.showAverage) {
        const vals = items.map((item) => parseFloat(item[column.key]) || 0);
        const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        summary[`avg_${column.key}`] = {
          label: `Average ${column.title}`,
          value: formatCellValue(avg, column),
        };
      }
    });
    return summary;
  }, [columns, items, formatCellValue]);

  // Build printable HTML honoring ALL Chrome-style print settings
  const buildPrintableHTML = () => {
    const pageNumbersToPrint = selectedPageInfo.pages;
    const isLandscape = layout === "landscape";
    const isBW = colorMode === "bw";
    const generatedAt = `${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`;

    const css = `
      @font-face {
        font-family: 'Bamini';
        src: url("fonts/bamini.ttf") format("truetype"), url("/fonts/bamini.ttf") format("truetype");
        font-weight: normal;
        font-style: normal;
        font-display: swap;
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      @page {
        size: ${paperSize} ${isLandscape ? "landscape" : "portrait"};
        margin: ${activeMargins.top}mm ${activeMargins.right}mm ${activeMargins.bottom}mm ${activeMargins.left}mm;
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
        font-size: 11px;
        line-height: 1.35;
        color: #172B4D;
        background: #FFFFFF;
        -webkit-print-color-adjust: ${backgroundGraphics ? "exact" : "economy"};
        print-color-adjust: ${backgroundGraphics ? "exact" : "economy"};
        ${isBW ? "filter: grayscale(100%);" : ""}
      }
      .print-page {
        page-break-after: always;
        zoom: ${effectiveScale}%;
        padding: 4px;
      }
      .print-page:last-child { page-break-after: auto; }
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        padding-bottom: 10px;
        margin-bottom: 12px;
        border-bottom: 2px solid #172B4D;
      }
      .page-title { font-size: 17px; font-weight: 700; color: #172B4D; }
      .page-meta { font-size: 10px; color: #44546F; text-align: right; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
      th {
        background-color: ${backgroundGraphics ? "#F1F2F4" : "#FFFFFF"} !important;
        border: 1px solid #8590A2;
        padding: 7px 8px;
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        color: #172B4D;
        text-align: left;
      }
      td {
        border: 1px solid #C1C7D0;
        padding: 6px 8px;
        font-size: 10.5px;
        vertical-align: top;
        word-break: break-word;
      }
      tr:nth-child(even) td {
        background-color: ${backgroundGraphics ? "#F7F8F9" : "#FFFFFF"} !important;
      }
      .num { text-align: right; font-variant-numeric: tabular-nums; }
      .summary-box {
        margin-top: 12px;
        padding: 10px 12px;
        border: 1px solid #C1C7D0;
        border-radius: 4px;
        background: ${backgroundGraphics ? "#F7F8F9" : "#FFFFFF"} !important;
      }
      .summary-title { font-weight: 700; font-size: 11px; margin-bottom: 6px; }
      .summary-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 10px; }
      .page-footer {
        margin-top: 14px;
        padding-top: 6px;
        border-top: 1px solid #DFE1E6;
        display: flex;
        justify-content: space-between;
        font-size: 9px;
        color: #626F86;
      }
    `;

    const pagesHtml = pageNumbersToPrint
      .map((pageNum, idx) => {
        const pageItems = allPages[pageNum - 1] || [];
        const startItem = (pageNum - 1) * rowsPerPage + 1;
        const endItem = Math.min(pageNum * rowsPerPage, items.length);
        const isLastSelected = idx === pageNumbersToPrint.length - 1;

        const headerHtml = showHeadersFooters
          ? `<div class="page-header">
              <div>
                <div class="page-title">${escapeHtml(title)}</div>
                <div style="font-size:10px;color:#44546F;">Items ${startItem}–${endItem} of ${items.length}</div>
              </div>
              <div class="page-meta">
                Generated ${escapeHtml(generatedAt)}<br/>
                Page ${pageNum} of ${totalPages}
              </div>
            </div>`
          : "";

        const summaryEntries = [
          ...Object.values(summaryData),
          ...(Array.isArray(customSummary) ? customSummary : []),
        ];

        const summaryHtml =
          isLastSelected && summaryEntries.length > 0
            ? `<div class="summary-box">
                <div class="summary-title">Summary</div>
                <div class="summary-grid">
                  ${summaryEntries
                    .map((s) => `<div><strong>${escapeHtml(s.label)}:</strong> ${escapeHtml(s.value)}</div>`)
                    .join("")}
                </div>
              </div>`
            : "";

        const footerRowHtml =
          isLastSelected && footerRow
            ? `<tfoot>
                <tr style="background:${backgroundGraphics ? "#E9F2FF" : "#FFFFFF"} !important;font-weight:700;">
                  ${columns
                    .map((col, colIdx) => {
                      const cellVal =
                        footerRow[col.key] !== undefined
                          ? footerRow[col.key]
                          : colIdx === 0
                          ? "TOTAL"
                          : "";
                      return `<td class="${col.type === "currency" || col.type === "number" ? "num" : ""}" style="border-top:2px solid #172B4D;font-weight:700;">${escapeHtml(cellVal)}</td>`;
                    })
                    .join("")}
                </tr>
              </tfoot>`
            : "";

        const footerHtml = showHeadersFooters
          ? `<div class="page-footer">
              <span>CableSoft — Cable TV Subscription Management System</span>
              <span>Page ${pageNum} of ${totalPages}</span>
            </div>`
          : "";

        return `
          <div class="print-page">
            ${headerHtml}
            <table>
              <thead>
                <tr>
                  ${columns
                    .map(
                      (col) =>
                        `<th class="${col.type === "currency" || col.type === "number" ? "num" : ""}" style="width:${
                          col.printWidth || "auto"
                        }">${escapeHtml(col.title)}</th>`
                    )
                    .join("")}
                </tr>
              </thead>
              <tbody>
                ${pageItems
                  .map(
                    (item) => `<tr>${columns
                      .map((col) => {
                        const styles = [];
                        if (col.customFont) {
                          styles.push(`font-family:'${col.customFont}', Arial, sans-serif`);
                          styles.push(`font-size:${col.printFontSize || "13px"}`);
                        } else if (col.fontSize) {
                          styles.push(`font-size:${col.fontSize}`);
                        }
                        if (col.fontWeight) styles.push(`font-weight:${col.fontWeight}`);
                        if (col.color && !isBW) styles.push(`color:${col.color}`);
                        return `<td class="${col.type === "currency" || col.type === "number" ? "num" : ""}" style="${styles.join(
                          ";"
                        )}">${escapeHtml(renderCellText(item, col))}</td>`;
                      })
                      .join("")}</tr>`
                  )
                  .join("")}
              </tbody>
              ${footerRowHtml}
            </table>
            ${summaryHtml}
            ${footerHtml}
          </div>`;
      })
      .join("");

    return `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(title)}</title>
          <style>${css}</style>
        </head>
        <body>${pagesHtml}</body>
      </html>`;
  };

  // Execute Print or Save as PDF
  const handleExecutePrint = async () => {
    if (!selectedPageInfo.valid) return;
    setPrinting(true);
    setStatusMessage(null);

    try {
      const html = buildPrintableHTML();
      const isSavePdf = destination === "save-as-pdf";
      const isSpecificPrinter = destination.startsWith("printer:");
      const deviceName = isSpecificPrinter ? destination.replace("printer:", "") : "";

      if (isElectronPrint) {
        const result = await window.electronAPI.printHTML(html, {
          destination: isSavePdf ? "save-as-pdf" : "printer",
          deviceName,
          silent: isSpecificPrinter, // direct silent print when user picked a specific printer; dialog when "system"
          landscape: layout === "landscape",
          pageSize: paperSize,
          copies: Number(copies) || 1,
          color: colorMode === "color",
          printBackground: backgroundGraphics,
          marginsType,
          margins: activeMargins,
          title,
        });

        if (result?.success) {
          setStatusMessage({
            type: "success",
            text: isSavePdf
              ? `Saved PDF to ${result.filePath}`
              : `Sent ${selectedPageInfo.pages.length} page(s) to printer`,
          });
          onPrint?.();
        } else if (!result?.canceled) {
          setStatusMessage({
            type: "danger",
            text: result?.error || "Print job failed",
          });
        }
      } else if (isMobileNative()) {
        // Android native PrintManager (supports both Save as PDF -> real .pdf and direct Wi-Fi/Cloud Printers)
        await DirectDb.printHtml({
          html,
          jobName: title || "CableSoft Report",
          landscape: layout === "landscape",
        });
        setStatusMessage({
          type: "success",
          text: "Opened Android Print / Save as PDF dialog",
        });
        onPrint?.();
      } else {
        // Browser fallback using hidden iframe (no popup blocker, clean cleanup)
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(html);
        doc.close();

        iframe.onload = () => {
          setTimeout(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
            setTimeout(() => {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }, 1000);
          }, 250);
        };
        onPrint?.();
      }
    } catch (err) {
      console.error("Print execution error:", err);
      setStatusMessage({ type: "danger", text: err.message || "Print failed" });
    } finally {
      setPrinting(false);
    }
  };

  // Compute live preview sheet dimensions (true 96dpi A4/Letter dimensions, scaled cleanly by previewZoom)
  const paperSpec = PAPER_SIZES[paperSize] || PAPER_SIZES.A4;
  const sheetWidthMm = layout === "landscape" ? paperSpec.heightMm : paperSpec.widthMm;
  const sheetHeightMm = layout === "landscape" ? paperSpec.widthMm : paperSpec.heightMm;
  const mmToPxBase = (mm) => (mm / 25.4) * 96;
  const baseSheetWidthPx = mmToPxBase(sheetWidthMm);
  const baseSheetHeightPx = mmToPxBase(sheetHeightMm);
  const zoomScale = previewZoom / 100;

  if (totalPages === 0 || items.length === 0) {
    return (
      <div className="ads-modal-blanket">
        <div className="ads-modal" style={{ maxWidth: "400px" }}>
          <div className="ads-modal-header">
            <h2 className="text-base font-semibold">No Data to Print</h2>
          </div>
          <div className="ads-modal-body">
            <p className="text-sm" style={{ color: "var(--ds-text-subtle)" }}>
              There are no records available to display in print preview.
            </p>
          </div>
          <div className="ads-modal-footer">
            <button onClick={onClose} className="ads-btn ads-btn-primary">
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSavePdf = destination === "save-as-pdf";
  const isMobileApp = isMobileNative();
  const primaryActionLabel = printing
    ? isSavePdf
      ? "Preparing PDF..."
      : "Printing..."
    : isMobileApp
    ? isSavePdf
      ? "Save PDF"
      : "Print"
    : isSavePdf
    ? "Save PDF"
    : "Print";
  const currentItems = allPages[currentPage - 1] || [];
  const isPageIncluded = selectedPageInfo.pages.includes(currentPage);

  return (
    <div
      className="ads-modal-blanket p-2 sm:p-4"
      style={{
        paddingTop: "max(8px, env(safe-area-inset-top, 8px))",
        paddingBottom: "max(8px, env(safe-area-inset-bottom, 8px))",
      }}
    >
      <div
        className="w-full max-w-[min(1280px,calc(100vw-16px))] sm:max-w-[min(1280px,calc(100vw-32px))] h-[94dvh] md:h-[92vh] rounded-xl overflow-hidden flex flex-col md:flex-row"
        style={{
          backgroundColor: "var(--ds-surface)",
          border: "1px solid var(--ds-border)",
          boxShadow: "var(--ds-shadow-overlay)",
        }}
      >
        {/* MOBILE-ONLY HEADER + TAB SWITCHER (< md) */}
        <div
          className="md:hidden flex-shrink-0 px-3.5 py-2.5 flex items-center justify-between gap-2"
          style={{
            backgroundColor: "var(--ds-surface)",
            borderBottom: "1px solid var(--ds-border)",
          }}
        >
          <div className="min-w-0">
            <h2 className="text-sm font-bold truncate" style={{ color: "var(--ds-text)" }}>
              Print Preview
            </h2>
            <p className="text-[11px] ads-tabular" style={{ color: "var(--ds-text-subtlest)" }}>
              {items.length} records · {selectedPageInfo.pages.length} pg
            </p>
          </div>

          <div
            className="inline-flex rounded-lg p-0.5 flex-shrink-0"
            style={{
              backgroundColor: "var(--ds-surface-sunken)",
              border: "1px solid var(--ds-border)",
            }}
          >
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors"
              style={{
                backgroundColor:
                  mobileTab === "preview"
                    ? "var(--ds-background-brand-bold)"
                    : "transparent",
                color:
                  mobileTab === "preview"
                    ? "var(--ds-text-inverse)"
                    : "var(--ds-text-subtle)",
              }}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("settings")}
              className="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors"
              style={{
                backgroundColor:
                  mobileTab === "settings"
                    ? "var(--ds-background-brand-bold)"
                    : "transparent",
                color:
                  mobileTab === "settings"
                    ? "var(--ds-text-inverse)"
                    : "var(--ds-text-subtle)",
              }}
            >
              Settings
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ads-btn ads-btn-subtle px-2 py-1 text-lg leading-none flex-shrink-0"
            aria-label="Close print preview"
          >
            ×
          </button>
        </div>

        {/* LEFT PANE: Live Interactive Paper Preview Canvas (Chrome Print Style) */}
        <div
          className={`${
            mobileTab === "preview" ? "flex" : "hidden"
          } md:flex flex-1 flex-col min-w-0 min-h-0`}
          style={{ backgroundColor: "#323639" }}
        >
          {/* Floating Preview Toolbar */}
          <div
            className="px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0"
            style={{
              backgroundColor: "#242628",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              color: "#F1F2F4",
            }}
          >
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="font-semibold truncate max-w-[220px]">{title}</span>
              <span className="opacity-60">•</span>
              <span className="opacity-80 ads-tabular">
                {selectedPageInfo.pages.length} {selectedPageInfo.pages.length === 1 ? "sheet" : "sheets"} selected
              </span>
            </div>

            {/* Page Navigation */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="px-1.5 sm:px-2 py-1 rounded text-xs disabled:opacity-40 hover:bg-white/10"
              >
                ‹ <span className="hidden sm:inline">Prev</span>
              </button>
              <span className="px-2 py-1 rounded text-xs ads-tabular whitespace-nowrap" style={{ backgroundColor: "rgba(255,255,255,0.1)" }}>
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="px-1.5 sm:px-2 py-1 rounded text-xs disabled:opacity-40 hover:bg-white/10"
              >
                <span className="hidden sm:inline">Next</span> ›
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(30, z - 10))}
                className="w-6 h-6 rounded flex items-center justify-center hover:bg-white/10 text-sm"
                title="Zoom out"
              >
                −
              </button>
              <button
                type="button"
                onClick={() =>
                  setPreviewZoom(
                    typeof window !== "undefined" && window.innerWidth < 768 ? 42 : 85
                  )
                }
                className="px-1.5 py-0.5 rounded text-xs ads-tabular hover:bg-white/10"
                title="Reset zoom"
              >
                {previewZoom}%
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(140, z + 10))}
                className="w-6 h-6 rounded flex items-center justify-center hover:bg-white/10 text-sm"
                title="Zoom in"
              >
                +
              </button>
            </div>
          </div>

          {/* Scrollable Paper Sheet Area — proportionally scaled true A4/Letter canvas */}
          <div className="flex-1 overflow-auto p-3 sm:p-6">
            <div
              className="mx-auto relative"
              style={{
                width: `${Math.round(baseSheetWidthPx * zoomScale)}px`,
                minHeight: `${Math.round(baseSheetHeightPx * zoomScale)}px`,
              }}
            >
              <div
                className="shadow-2xl relative flex flex-col"
                style={{
                  backgroundColor: "#FFFFFF",
                  color: "#172B4D",
                  width: `${baseSheetWidthPx}px`,
                  minHeight: `${baseSheetHeightPx}px`,
                  padding: `${mmToPxBase(activeMargins.top)}px ${mmToPxBase(
                    activeMargins.right
                  )}px ${mmToPxBase(activeMargins.bottom)}px ${mmToPxBase(
                    activeMargins.left
                  )}px`,
                  transform: `scale(${zoomScale})`,
                  transformOrigin: "top left",
                  filter: colorMode === "bw" ? "grayscale(100%)" : "none",
                  opacity: isPageIncluded ? 1 : 0.45,
                }}
              >
              {!isPageIncluded && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded text-[11px] font-bold uppercase bg-red-600 text-white">
                  Excluded by page range
                </div>
              )}

              <div
                style={{
                  transform: `scale(${effectiveScale / 100})`,
                  transformOrigin: "top left",
                  width: `${10000 / effectiveScale}%`,
                }}
              >
                {/* Live Header */}
                {showHeadersFooters && (
                  <div
                    className="flex justify-between items-end pb-2.5 mb-3"
                    style={{ borderBottom: "2px solid #172B4D" }}
                  >
                    <div>
                      <div className="text-base font-bold" style={{ color: "#172B4D" }}>{title}</div>
                      <div className="text-[10px]" style={{ color: "#44546F" }}>
                        Items {(currentPage - 1) * rowsPerPage + 1}–
                        {Math.min(currentPage * rowsPerPage, items.length)} of {items.length}
                      </div>
                    </div>
                    <div className="text-[10px] text-right" style={{ color: "#44546F" }}>
                      <div>{new Date().toLocaleDateString()}</div>
                      <div>
                        Page {currentPage} of {totalPages}
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Table */}
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th
                          key={column.key}
                          className={`px-2 py-1.5 font-bold uppercase text-[9px] ${
                            column.type === "currency" || column.type === "number" ? "text-right" : "text-left"
                          }`}
                          style={{
                            backgroundColor: backgroundGraphics ? "#F1F2F4" : "#FFFFFF",
                            color: "#172B4D",
                            border: "1px solid #8590A2",
                            width: column.printWidth || "auto",
                          }}
                        >
                          {column.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {currentItems.map((item, idx) => (
                      <tr
                        key={item.account_id || item.id || idx}
                        style={{
                          backgroundColor: backgroundGraphics && idx % 2 === 1 ? "#F7F8F9" : "#FFFFFF",
                        }}
                      >
                        {columns.map((column) => (
                          <td
                            key={column.key}
                            className={`px-2 py-1 ${
                              column.type === "currency" || column.type === "number" ? "text-right ads-tabular" : ""
                            }`}
                            style={{
                              color: "#172B4D",
                              border: "1px solid #C1C7D0",
                              fontFamily: column.customFont
                                ? `'${column.customFont}', Arial, sans-serif`
                                : undefined,
                              fontWeight: column.fontWeight || undefined,
                            }}
                          >
                            {renderCellText(item, column)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {currentPage === totalPages && footerRow && (
                    <tfoot>
                      <tr
                        style={{
                          backgroundColor: backgroundGraphics ? "#E9F2FF" : "#FFFFFF",
                          fontWeight: 700,
                        }}
                      >
                        {columns.map((column, colIdx) => {
                          const cellVal =
                            footerRow[column.key] !== undefined
                              ? footerRow[column.key]
                              : colIdx === 0
                              ? "TOTAL"
                              : "";
                          return (
                            <td
                              key={column.key}
                              className={`px-2 py-1.5 font-bold ${
                                column.type === "currency" || column.type === "number"
                                  ? "text-right ads-tabular"
                                  : ""
                              }`}
                              style={{
                                color: "#172B4D",
                                border: "1px solid #8590A2",
                                borderTop: "2px solid #172B4D",
                              }}
                            >
                              {cellVal}
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  )}
                </table>

                {/* Summary on last page */}
                {currentPage === totalPages &&
                  (Object.keys(summaryData).length > 0 ||
                    (Array.isArray(customSummary) && customSummary.length > 0)) && (
                    <div
                      className="mt-3 p-2.5 rounded text-[10px]"
                      style={{
                        backgroundColor: backgroundGraphics ? "#F7F8F9" : "#FFFFFF",
                        color: "#172B4D",
                        border: "1px solid #C1C7D0",
                      }}
                    >
                      <div className="font-bold mb-1" style={{ color: "#172B4D" }}>Summary</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          ...Object.values(summaryData),
                          ...(Array.isArray(customSummary) ? customSummary : []),
                        ].map((s, idx) => (
                          <div key={idx}>
                            <strong>{s.label}:</strong> {s.value}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Live Footer */}
                {showHeadersFooters && (
                  <div
                    className="mt-4 pt-2 flex justify-between text-[9px]"
                    style={{
                      borderTop: "1px solid #C1C7D0",
                      color: "#626F86",
                    }}
                  >
                    <span>CableSoft — Cable TV Subscription Management System</span>
                    <span>
                      Page {currentPage} of {totalPages}
                    </span>
                  </div>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Chrome-Style Print Settings Sidebar (340px on desktop, tab on mobile) */}
        <aside
          className={`${
            mobileTab === "settings" ? "flex flex-1" : "hidden"
          } md:flex md:flex-none w-full md:w-[340px] flex-col min-h-0`}
          style={{
            backgroundColor: "var(--ds-surface)",
            borderLeft: "1px solid var(--ds-border)",
          }}
        >
          {/* Sidebar Header (desktop only — mobile uses top tab header) */}
          <div
            className="hidden md:flex px-5 py-4 items-center justify-between flex-shrink-0"
            style={{ borderBottom: "1px solid var(--ds-border)" }}
          >
            <div>
              <h2 className="text-base font-bold" style={{ color: "var(--ds-text)" }}>
                Print
              </h2>
              <p className="text-xs mt-0.5 ads-tabular" style={{ color: "var(--ds-text-subtlest)" }}>
                {items.length} records · {selectedPageInfo.pages.length} page
                {selectedPageInfo.pages.length !== 1 ? "s" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ads-btn ads-btn-subtle px-2 py-1 text-lg leading-none"
              aria-label="Close print preview"
            >
              ×
            </button>
          </div>

          {/* Scrollable Settings Controls */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {statusMessage && (
              <div
                className={`ads-banner ${
                  statusMessage.type === "success" ? "ads-banner-success" : "ads-banner-danger"
                } text-xs`}
              >
                <span className="break-all">{statusMessage.text}</span>
              </div>
            )}

            {/* Destination */}
            <div>
              <label className="ads-label">Destination</label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="ads-select"
              >
                <option value="save-as-pdf">Save as PDF</option>
                {printers.map((p) => (
                  <option key={p.name} value={`printer:${p.name}`}>
                    {p.displayName}
                    {p.isDefault ? " (Default)" : ""}
                  </option>
                ))}
                <option value="system">System Print Dialog...</option>
              </select>
            </div>

            {/* Pages / Page Range */}
            <div>
              <label className="ads-label">Pages</label>
              <select
                value={pagesMode}
                onChange={(e) => {
                  const next = e.target.value;
                  setPagesMode(next);
                  if (next === "range") {
                    setRangeFrom(1);
                    setRangeTo(totalPages);
                  } else if (next === "custom" && !customRange) {
                    setCustomRange(totalPages > 1 ? `1-${totalPages}` : "1");
                  }
                }}
                className="ads-select"
                data-tooltip="Choose all pages, a From–To page range, odd/even, or custom pages"
              >
                <option value="all">All ({totalPages} {totalPages === 1 ? "page" : "pages"})</option>
                <option value="range">Page range (From – To)</option>
                <option value="current">Current page (Page {currentPage})</option>
                <option value="odd">Odd pages only</option>
                <option value="even">Even pages only</option>
                <option value="custom">Custom (e.g. 1-3, 5)</option>
              </select>

              {pagesMode === "range" && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium block mb-1" style={{ color: "var(--ds-text-subtlest)" }}>
                      From Page
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={rangeFrom}
                      onChange={(e) => setRangeFrom(e.target.value)}
                      className="ads-input ads-tabular"
                      data-tooltip={`Starting page number (1 to ${totalPages})`}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium block mb-1" style={{ color: "var(--ds-text-subtlest)" }}>
                      To Page
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={rangeTo}
                      onChange={(e) => setRangeTo(e.target.value)}
                      className="ads-input ads-tabular"
                      data-tooltip={`Ending page number (1 to ${totalPages})`}
                    />
                  </div>
                </div>
              )}

              {pagesMode === "custom" && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={customRange}
                    onChange={(e) => setCustomRange(e.target.value)}
                    placeholder={`e.g. 1-${Math.min(3, totalPages)}, ${totalPages}`}
                    className="ads-input"
                    data-tooltip="Enter comma-separated page numbers or ranges (e.g. 1-3, 5, 8-10)"
                  />
                  <p className="text-[11px] mt-1" style={{ color: "var(--ds-text-subtlest)" }}>
                    Separate pages with commas and ranges with hyphens (1–{totalPages})
                  </p>
                </div>
              )}

              {selectedPageInfo.valid && pagesMode !== "all" && (
                <p className="text-[11px] mt-1.5 font-medium ads-tabular" style={{ color: "var(--ds-text-accent-blue)" }}>
                  Printing {selectedPageInfo.pages.length} of {totalPages}{" "}
                  {totalPages === 1 ? "page" : "pages"}
                </p>
              )}

              {!selectedPageInfo.valid && selectedPageInfo.error && (
                <p className="text-xs mt-1" style={{ color: "var(--ds-text-accent-red)" }}>
                  {selectedPageInfo.error}
                </p>
              )}
            </div>

            {/* Copies (for physical printers) */}
            {!isSavePdf && (
              <div>
                <label className="ads-label">Copies</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)))}
                  className="ads-input ads-tabular"
                />
              </div>
            )}

            {/* Layout */}
            <div>
              <label className="ads-label">Layout</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "portrait", label: "Portrait" },
                  { id: "landscape", label: "Landscape" },
                ].map((opt) => {
                  const active = layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLayout(opt.id)}
                      className="ads-btn"
                      style={{
                        backgroundColor: active ? "var(--ds-background-selected)" : "var(--ds-surface-sunken)",
                        color: active ? "var(--ds-text-selected)" : "var(--ds-text-subtle)",
                        borderColor: active ? "var(--ds-border-accent-blue)" : "var(--ds-border)",
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color */}
            <div>
              <label className="ads-label">Color</label>
              <select
                value={colorMode}
                onChange={(e) => setColorMode(e.target.value)}
                className="ads-select"
              >
                <option value="color">Color</option>
                <option value="bw">Black and white</option>
              </select>
            </div>

            {/* More settings accordion */}
            <div style={{ borderTop: "1px solid var(--ds-border)", paddingTop: "12px" }}>
              <button
                type="button"
                onClick={() => setShowMoreSettings((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider py-1"
                style={{ color: "var(--ds-text-subtle)" }}
              >
                <span>More settings</span>
                <svg
                  className={`w-4 h-4 transition-transform ${showMoreSettings ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showMoreSettings && (
                <div className="mt-3 space-y-4">
                  {/* Paper Size */}
                  <div>
                    <label className="ads-label">Paper size</label>
                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value)}
                      className="ads-select"
                    >
                      {Object.entries(PAPER_SIZES).map(([key, spec]) => (
                        <option key={key} value={key}>
                          {spec.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Rows per page */}
                  <div>
                    <label className="ads-label">Rows per page</label>
                    <select
                      value={rowsPerPage}
                      onChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
                      className="ads-select ads-tabular"
                    >
                      {[10, 15, 20, 25, 30, 50].map((n) => (
                        <option key={n} value={n}>
                          {n} rows per page
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Margins */}
                  <div>
                    <label className="ads-label">Margins</label>
                    <select
                      value={marginsType}
                      onChange={(e) => setMarginsType(e.target.value)}
                      className="ads-select"
                    >
                      <option value="default">Default (10 mm)</option>
                      <option value="minimum">Minimum (5 mm)</option>
                      <option value="none">None (0 mm)</option>
                      <option value="custom">Custom</option>
                    </select>

                    {marginsType === "custom" && (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {["top", "right", "bottom", "left"].map((side) => (
                          <div key={side}>
                            <span className="text-[11px] capitalize" style={{ color: "var(--ds-text-subtlest)" }}>
                              {side} (mm)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={50}
                              value={customMargins[side]}
                              onChange={(e) =>
                                setCustomMargins((prev) => ({
                                  ...prev,
                                  [side]: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                                }))
                              }
                              className="ads-input ads-tabular mt-0.5"
                              style={{ padding: "4px 8px", fontSize: "12px" }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Scale */}
                  <div>
                    <label className="ads-label">Scale</label>
                    <select
                      value={scaleMode}
                      onChange={(e) => setScaleMode(e.target.value)}
                      className="ads-select"
                    >
                      <option value="default">Default (100%)</option>
                      <option value="custom">Custom</option>
                    </select>

                    {scaleMode === "custom" && (
                      <div className="flex items-center gap-2 mt-2">
                        <input
                          type="range"
                          min={50}
                          max={200}
                          step={5}
                          value={customScale}
                          onChange={(e) => setCustomScale(Number(e.target.value))}
                          className="flex-1"
                        />
                        <input
                          type="number"
                          min={50}
                          max={200}
                          value={customScale}
                          onChange={(e) => setCustomScale(Number(e.target.value))}
                          className="ads-input ads-tabular w-16 text-center"
                          style={{ padding: "4px 6px", fontSize: "12px" }}
                        />
                        <span className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>%</span>
                      </div>
                    )}
                  </div>

                  {/* Options Checkboxes */}
                  <div className="space-y-2 pt-1">
                    <div className="ads-label">Options</div>
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showHeadersFooters}
                        onChange={(e) => setShowHeadersFooters(e.target.checked)}
                      />
                      <span>Headers and footers</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={backgroundGraphics}
                        onChange={(e) => setBackgroundGraphics(e.target.checked)}
                      />
                      <span>Background graphics</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer Actions (desktop sidebar footer) */}
          <div
            className="hidden md:flex px-5 py-3.5 items-center justify-end gap-2.5 flex-shrink-0"
            style={{ borderTop: "1px solid var(--ds-border)" }}
          >
            <button type="button" onClick={onClose} className="ads-btn ads-btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecutePrint}
              disabled={printing || !selectedPageInfo.valid}
              className="ads-btn ads-btn-primary"
            >
              {primaryActionLabel}
            </button>
          </div>
        </aside>

        {/* MOBILE-ONLY STICKY FOOTER (always visible on both Preview & Settings tabs) */}
        <div
          className="md:hidden px-4 py-3 flex items-center justify-between gap-2.5 flex-shrink-0"
          style={{
            backgroundColor: "var(--ds-surface)",
            borderTop: "1px solid var(--ds-border)",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="ads-btn ads-btn-secondary flex-1 justify-center text-xs py-2"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExecutePrint}
            disabled={printing || !selectedPageInfo.valid}
            className="ads-btn ads-btn-primary flex-1 justify-center text-xs py-2"
          >
            {primaryActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrintPreview;
