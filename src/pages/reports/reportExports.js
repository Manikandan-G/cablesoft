import { DatabaseService } from "../../services/databaseService";
import { formatDate } from "./reportUtils";
import { exportTableToDocx } from "../../utils/wordExport";
import { getLocalDateString } from "../../utils/dateUtils";

  // Export billing report in multiple formats (respects hiddenColumns)
  const exportBillingReport = async (filters, format = "csv", hiddenColumns = []) => {
    try {
      const hiddenSet = new Set(hiddenColumns || []);
      const billFilters = {
        area: filters.area,
        street: filters.street,
        code: filters.code,
        status: "all", // Export all statuses by default
      };

      const bills = await DatabaseService.getBillsByDateRange(
        filters.fromDate,
        filters.toDate,
        billFilters
      );

      if (!bills || bills.length === 0) {
        alert("No data found for the selected criteria.");
        return;
      }

      const allCols = [
        { key: "bill_id", header: "Bill ID", value: (b) => b.bill_id || "" },
        { key: "subscriber", header: "Subscriber Name", value: (b) => b.subscriber_name || "" },
        { key: "code", header: "Connection Code", value: (b) => b.subscriber_code || "" },
        { key: "location", header: "Area", value: (b) => b.area || "" },
        { key: "location", header: "Street", value: (b) => b.street || "" },
        { key: "amount", header: "Bill Amount (₹)", value: (b) => parseFloat(b.total_due || 0).toFixed(2) },
        { key: "amount", header: "Paid Amount (₹)", value: (b) => parseFloat(b.paid_amount || 0).toFixed(2) },
        { key: "amount", header: "Outstanding (₹)", value: (b) => Math.max(0, parseFloat(b.total_due || 0) - parseFloat(b.paid_amount || 0)).toFixed(2) },
        { key: "status", header: "Status", value: (b) => b.bill_status || "" },
        { key: "date", header: "Bill Date", value: (b) => new Date(b.bill_date).toLocaleDateString() },
        { key: "date", header: "Due Date", value: (b) => (b.due_date ? new Date(b.due_date).toLocaleDateString() : "") },
      ];
      const activeCols = allCols.filter((c) => !hiddenSet.has(c.key));
      const csvHeaders = activeCols.map((c) => c.header);
      const csvData = bills.map((bill) => activeCols.map((c) => c.value(bill)));

      // Generate report based on format
      switch (format) {
        case "csv":
          await exportBillsAsCSV(csvHeaders, csvData, filters, bills.length);
          break;
        case "word":
          await exportBillsAsWord(csvHeaders, csvData, filters, bills.length);
          break;
        case "pdf":
          await exportBillsAsPDF(csvHeaders, csvData, filters, bills.length);
          break;
        case "collection":
          await exportCollectionReceipts(bills, filters);
          break;
        default:
          throw new Error(`Unsupported format: ${format}`);
      }
    } catch (error) {
      console.error("Error exporting billing report:", error);
      throw error;
    }
  };

  // Export billing data as CSV
  const exportBillsAsCSV = async (headers, data, filters, totalCount) => {
    const csvContent = [
      headers.join(","),
      ...data.map((row) => row.map((field) => `"${field}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    const filename = `billing_report_${filters.fromDate}_to_${filters.toDate}.csv`;
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
      URL.revokeObjectURL(url);

    console.log(`Exported ${totalCount} bills to ${filename}`);
  };

  // Export billing data as Word document (HTML-based)
  const exportBillsAsWord = async (headers, data, filters, totalCount) => {
    const appliedFilters = [
      filters.area && `Area: ${filters.area}`,
      filters.street && `Street: ${filters.street}`,
      filters.code && `Code: ${filters.code}`,
    ].filter(Boolean);
    await exportTableToDocx({
      title: "Bills Generated Report",
      subtitle: `Report Period: ${formatDate(filters.fromDate)} to ${formatDate(filters.toDate)}`,
      metaLines: [
        `Total Bills Found: ${totalCount}`,
        appliedFilters.length > 0 ? `Filters Applied: ${appliedFilters.join(", ")}` : "",
      ],
      headers,
      rows: data,
      columnOptions: headers.map((h) => ({
        font: /subscriber name/i.test(h) ? "Bamini" : "Calibri",
        align: /amount|due|paid|balance|outstanding/i.test(h) ? "right" : "left",
      })),
      fileName: `billing_report_${filters.fromDate}_to_${filters.toDate}.docx`,
    });
  };

  // Export billing data as PDF
  const exportBillsAsPDF = async (headers, data, filters, totalCount) => {
    try {
      // Create a print-friendly HTML content
      const htmlContent = `
        <html>
          <head>
            <title>Bills Generated Report</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                margin: 20px; 
                font-size: 12px;
              }
              .header { 
                text-align: center; 
                margin-bottom: 20px; 
              }
              .title { 
                font-size: 18px; 
                font-weight: bold; 
                margin-bottom: 10px; 
              }
              .subtitle { 
                font-size: 14px; 
                margin-bottom: 5px; 
              }
              .filters { 
                margin-bottom: 20px; 
                font-style: italic; 
              }
              table { 
                width: 100%; 
                border-collapse: collapse; 
                margin-bottom: 20px; 
              }
              th, td { 
                border: 1px solid #ddd; 
                padding: 8px; 
                text-align: left; 
              }
              th { 
                background-color: #f2f2f2; 
                font-weight: bold; 
              }
              tr:nth-child(even) { 
                background-color: #f9f9f9; 
              }
              .footer { 
                margin-top: 20px; 
                font-size: 10px; 
                color: #666; 
              }
              .subscriber-name { 
                font-family: 'Bamini', Arial, sans-serif; 
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title">Bills Generated Report</div>
              <div class="subtitle">Report Period: ${formatDate(
                filters.fromDate
              )} to ${formatDate(filters.toDate)}</div>
              ${
                filters.area || filters.street || filters.code
                  ? `
                <div class="filters">
                  Filters Applied: ${[
                    filters.area && `Area: ${filters.area}`,
                    filters.street && `Street: ${filters.street}`,
                    filters.code && `Code: ${filters.code}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              `
                  : ""
              }
              <div class="subtitle">Total Bills: ${totalCount}</div>
            </div>
            
            <table>
              <thead>
                <tr>
                  ${headers.map((header) => `<th>${header}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${data
                  .map(
                    (row) => `
                  <tr>
                    ${row
                      .map(
                        (cell, index) => `
                      <td ${/subscriber name/i.test(headers[index] || "") ? 'class="subscriber-name"' : ""}>${
                          cell || ""
                        }</td>
                    `
                      )
                      .join("")}
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
            
            <div class="footer">
              Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
            </div>
          </body>
        </html>
      `;

      // Create a new window and print
      const printWindow = window.open("", "_blank");
      printWindow.document.write(htmlContent);
      printWindow.document.close();

      // Wait for content to load then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
          printWindow.close();
        }, 250);
      };

      console.log(`Generated PDF for ${totalCount} bills`);
    } catch (error) {
      console.error("Error creating PDF:", error);
      throw error;
    }
  };

  // Export collection receipts as Word document (2x4 grid - 8 receipts per page)
  const exportCollectionReceipts = async (bills, filters) => {
    try {
      const unpaidBills = (bills || []).filter(
        (bill) => Math.max(0, (bill.total_due || 0) - (bill.paid_amount || 0)) > 0.005
      );
      if (unpaidBills.length === 0) {
        alert("No unpaid bills found for generating collection receipts.");
        return;
      }

      // Function to create a single receipt HTML
      const createReceiptHTML = (bill) => {
        const amountDue = Math.max(
          0,
          parseFloat(bill.total_due || 0) - parseFloat(bill.paid_amount || 0)
        ).toFixed(2);

        return `
          <div class="receipt-container">
            <div class="receipt-header">
              VIGNESH CATV - KALLAKURICHI - Ph: 9443877274
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Name:</div>
              <div class="field-value subscriber-name">${
                bill.subscriber_name || ""
              }</div>
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Code:</div>
              <div class="field-value">${bill.subscriber_code || ""}</div>
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Area:</div>
              <div class="field-value">${bill.area || ""} - ${
          bill.street || ""
        }</div>
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Amount Due:</div>
              <div class="field-value amount">₹ ${amountDue}</div>
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Amount Paid:</div>
              <div class="field-value">₹</div>
            </div>
            
            <div class="receipt-field">
              <div class="field-label">Date:</div>
              <div class="field-value"></div>
            </div>
            
            <div class="receipt-signatures">
              <div class="signature-line"></div>
              <div class="signature-line"></div>
            </div>
            
            <div class="receipt-footer">
              Bill ID: ${
                bill.bill_id || ""
              } | Generated: ${new Date().toLocaleDateString()}
            </div>
          </div>
        `;
      };

      // Create receipts in groups of 8 (2x4 grid per page)
      let htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' 
              xmlns:w='urn:schemas-microsoft-com:office:word' 
              xmlns='http://www.w3.org/TR/REC-html40'>
          <head>
            <meta charset='utf-8'>
            <title>Collection Receipts</title>
            <!--[if gte mso 9]>
            <xml>
              <w:WordDocument>
                <w:View>Print</w:View>
                <w:Zoom>90</w:Zoom>
                <w:DoNotPromptForConvert/>
                <w:DoNotShowRevisions/>
                <w:DoNotPrintRevisions/>
                <w:DoNotShowComments/>
                <w:DoNotShowInsertionsAndDeletions/>
                <w:DoNotShowPropertyChanges/>
              </w:WordDocument>
            </xml>
            <![endif]-->
            <style>
              @page {
                size: A4;
                margin-top: 0.5cm;
                margin-bottom: 0.5cm;
                margin-left: 0.5cm;
                margin-right: 0.5cm;
              }
              body { 
                font-family: Arial, sans-serif; 
                margin: 0;
                padding: 0;
              }
              .page-table {
                width: 100%;
                border-collapse: separate;
                border-spacing: 3mm;
                page-break-after: always;
                table-layout: fixed;
              }
              .page-table:last-child {
                page-break-after: avoid;
              }
              .receipt-cell {
                width: 50%;
                height: 6.2cm;
                vertical-align: top;
                page-break-inside: avoid;
                padding: 0;
                border: none;
              }
              .subscriber-name {
                font-family: 'Bamini', Arial, sans-serif;
              }
              /* Enhanced compatibility styles for LibreOffice */
              .receipt-container {
                border: 2px solid #000;
                padding: 10px;
                height: 100%;
                width: 100%;
                box-sizing: border-box;
                font-family: Arial, sans-serif;
                background-color: white;
              }
              .receipt-header {
                text-align: center;
                font-weight: bold;
                font-size: 11px;
                margin-bottom: 8px;
                border-bottom: 2px solid #000;
                padding-bottom: 3px;
              }
              .receipt-field {
                margin-bottom: 6px;
                overflow: hidden;
                clear: both;
              }
              .field-label {
                font-weight: bold;
                width: 100px;
                float: left;
                font-size: 10px;
                line-height: 16px;
              }
              .field-value {
                margin-left: 100px;
                border-bottom: 1px solid #000;
                padding-bottom: 1px;
                min-height: 16px;
                font-size: 10px;
                line-height: 16px;
              }
              .field-value.subscriber-name {
                font-family: 'Bamini', Arial, sans-serif;
                font-size: 13px;
              }
              .field-value.amount {
                font-weight: bold;
                font-size: 11px;
              }
              .receipt-signatures {
                margin-top: 8px;
                overflow: hidden;
                clear: both;
              }
              .signature-line {
                width: 48%;
                border-bottom: 1px solid #000;
                height: 20px;
                float: left;
                margin-right: 4%;
              }
              .signature-line:last-child {
                margin-right: 0;
              }
              .receipt-footer {
                text-align: center;
                font-size: 8px;
                margin-top: 6px;
                clear: both;
              }
            </style>
          </head>
          <body>
      `;

      // Group unpaid bills into pages of 8
      for (let i = 0; i < unpaidBills.length; i += 8) {
        const pageReceipts = unpaidBills.slice(i, i + 8);

        htmlContent += '<table class="page-table">';

        // Create 4 rows of 2 receipts each
        for (let row = 0; row < 4; row++) {
          htmlContent += "<tr>";

          // Two receipts per row
          for (let col = 0; col < 2; col++) {
            const receiptIndex = row * 2 + col;
            htmlContent += '<td class="receipt-cell">';

            if (receiptIndex < pageReceipts.length) {
              htmlContent += createReceiptHTML(pageReceipts[receiptIndex]);
            } else {
              // Empty cell for incomplete pages
              htmlContent += "&nbsp;";
            }

            htmlContent += "</td>";
          }

          htmlContent += "</tr>";
        }

        htmlContent += "</table>";
      }

      htmlContent += `
          </body>
        </html>
      `;

      // Create downloadable Word document
      const blob = new Blob(["\ufeff", htmlContent], {
        type: "application/msword",
      });

      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);

      link.setAttribute("href", url);
      const filename = `collection_receipts_${filters.fromDate}_to_${filters.toDate}.doc`;
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Cleanup
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 100);

      console.log(
        `Generated collection receipts for ${bills.length} bills in ${Math.ceil(
          bills.length / 8
        )} pages`
      );
    } catch (error) {
      console.error("Error creating collection receipts:", error);
      throw error;
    }
  };

  // Export connection report in multiple formats (respects hiddenColumns)
  const exportConnectionReport = async (filters, format = "csv", hiddenColumns = []) => {
    try {
      const hiddenSet = new Set(hiddenColumns || []);
      const data = await DatabaseService.getConnectionActivityByDate(
        filters.fromDate,
        filters.toDate,
        null, // activity_type (null for both)
        1000 // limit
      );

      // Apply additional filters
      let filteredData = data;

      if (filters.code) {
        filteredData = filteredData.filter((item) =>
          `${item.street_id}-${item.connection_id}`.includes(filters.code)
        );
      }

      if (filters.area) {
        filteredData = filteredData.filter(
          (item) => item.area === filters.area
        );
      }

      if (filters.street) {
        filteredData = filteredData.filter(
          (item) => item.street === filters.street
        );
      }

      if (!filteredData || filteredData.length === 0) {
        alert("No data found for the selected criteria.");
        return;
      }

      const allCols = [
        { key: "status", header: "Activity Type", value: (a) => a.activity_type || "" },
        { key: "subscriber", header: "Subscriber Name", value: (a) => a.subscriber_name || "" },
        { key: "code", header: "Connection Code", value: (a) => `${a.street_id}-${a.connection_id}` },
        { key: "location", header: "Area", value: (a) => a.area || "" },
        { key: "location", header: "Street", value: (a) => a.street || "" },
        { key: "reason", header: "Reason", value: (a) => a.reason || "" },
        { key: "date", header: "Date", value: (a) => new Date(a.activity_date).toLocaleDateString() },
        {
          key: "date",
          header: "Time",
          value: (a) =>
            new Date(a.activity_date).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
        },
      ];
      const activeCols = allCols.filter((c) => !hiddenSet.has(c.key));
      const csvHeaders = activeCols.map((c) => c.header);
      const csvData = filteredData.map((activity) => activeCols.map((c) => c.value(activity)));

      // Export in the requested format (for now, just CSV - can extend later)
      if (format === "csv") {
        const csvContent = [
          csvHeaders.join(","),
          ...csvData.map((row) => row.map((field) => `"${field}"`).join(",")),
        ].join("\n");

        const blob = new Blob([csvContent], {
          type: "text/csv;charset=utf-8;",
        });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);

        link.setAttribute("href", url);
        const filename = `connection_activity_${filters.fromDate}_to_${filters.toDate}.csv`;
        link.setAttribute("download", filename);
        link.style.visibility = "hidden";

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      URL.revokeObjectURL(url);

        console.log(
          `Exported ${filteredData.length} activities to ${filename}`
        );
      } else if (format === "word") {
        await exportTableToDocx({
          title: "Connection Activity Report",
          subtitle: `Report Period: ${formatDate(filters.fromDate)} to ${formatDate(filters.toDate)}`,
          metaLines: [`Total Activities Found: ${filteredData.length}`],
          headers: csvHeaders,
          rows: csvData,
          columnOptions: csvHeaders.map((_, idx) => ({
            font: idx === 1 ? "Bamini" : "Calibri",
          })),
          fileName: `connection_activity_${filters.fromDate}_to_${filters.toDate}.docx`,
        });
      } else {
        return exportConnectionReport(filters, "csv");
      }
    } catch (error) {
      console.error("Error exporting connection report:", error);
      throw error;
    }
  };

  // Export payment report in multiple formats (respects hiddenColumns)
  const exportPaymentReport = async (filters, format = "csv", hiddenColumns = []) => {
    try {
      const hiddenSet = new Set(hiddenColumns || []);
      const paymentFilters = {
        area: filters.area,
        street: filters.street,
        code: filters.code,
        payment_method: filters.payment_method || "all",
      };

      const payments = await DatabaseService.getPaymentsByDateRange(
        filters.fromDate,
        filters.toDate,
        paymentFilters
      );

      if (!payments || payments.length === 0) {
        alert("No data found for the selected criteria.");
        return;
      }

      const allCols = [
        { key: "payment_id", header: "Payment ID", value: (p) => p.payment_id || "" },
        { key: "subscriber", header: "Subscriber Name", value: (p) => p.subscriber_name || "" },
        { key: "code", header: "Connection Code", value: (p) => p.subscriber_code || "" },
        { key: "location", header: "Area", value: (p) => p.area || "" },
        { key: "location", header: "Street", value: (p) => p.street || "" },
        { key: "amount", header: "Amount (₹)", value: (p) => parseFloat(p.amount || 0).toFixed(2) },
        { key: "method", header: "Payment Method", value: (p) => p.payment_method || "" },
        { key: "date", header: "Payment Date", value: (p) => new Date(p.payment_date).toLocaleDateString() },
        { key: "notes", header: "Notes", value: (p) => p.notes || "" },
      ];
      const activeCols = allCols.filter((c) => !hiddenSet.has(c.key));
      const csvHeaders = activeCols.map((c) => c.header);
      const csvData = payments.map((payment) => activeCols.map((c) => c.value(payment)));

      // Export in the requested format
      if (format === "csv") {
        await exportPaymentsAsCSV(
          csvHeaders,
          csvData,
          filters,
          payments.length
        );
      } else if (format === "word") {
        await exportPaymentsAsWord(
          csvHeaders,
          csvData,
          filters,
          payments.length
        );
      } else if (format === "pdf") {
        await exportPaymentsAsPDF(
          csvHeaders,
          csvData,
          filters,
          payments.length
        );
      } else {
        throw new Error(`Unsupported format: ${format}`);
      }
    } catch (error) {
      console.error("Error exporting payment report:", error);
      throw error;
    }
  };

  // Export payments as CSV
  const exportPaymentsAsCSV = async (headers, data, filters, totalCount) => {
    const csvContent = [
      headers.join(","),
      ...data.map((row) => row.map((field) => `"${field}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    const filename = `payment_report_${filters.fromDate}_to_${filters.toDate}.csv`;
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
      URL.revokeObjectURL(url);

    console.log(`Exported ${totalCount} payments to ${filename}`);
  };

  // Export payments as Word document
  const exportPaymentsAsWord = async (headers, data, filters, totalCount) => {
    const appliedFilters = [
      filters.area && `Area: ${filters.area}`,
      filters.street && `Street: ${filters.street}`,
      filters.code && `Code: ${filters.code}`,
    ].filter(Boolean);
    await exportTableToDocx({
      title: "Payment Collection Report",
      subtitle: `Report Period: ${formatDate(filters.fromDate)} to ${formatDate(filters.toDate)}`,
      metaLines: [
        `Total Payments Found: ${totalCount}`,
        appliedFilters.length > 0 ? `Filters Applied: ${appliedFilters.join(", ")}` : "",
      ],
      headers,
      rows: data,
      columnOptions: headers.map((h) => ({
        font: /subscriber name/i.test(h) ? "Bamini" : "Calibri",
        align: /amount|credit|paid/i.test(h) ? "right" : "left",
      })),
      fileName: `payment_report_${filters.fromDate}_to_${filters.toDate}.docx`,
    });
  };

  // Export payments as PDF
  const exportPaymentsAsPDF = async (headers, data, filters, totalCount) => {
    try {
      const htmlContent = `
        <html>
          <head>
            <title>Payment Collection Report</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                margin: 20px; 
                font-size: 12px;
              }
              .header { 
                text-align: center; 
                margin-bottom: 20px; 
              }
              .title { 
                font-size: 18px; 
                font-weight: bold; 
                margin-bottom: 10px; 
              }
              .subtitle { 
                font-size: 14px; 
                margin-bottom: 5px; 
              }
              .filters { 
                margin-bottom: 20px; 
                font-style: italic; 
              }
              table { 
                width: 100%; 
                border-collapse: collapse; 
                margin-bottom: 20px; 
              }
              th, td { 
                border: 1px solid #ddd; 
                padding: 8px; 
                text-align: left; 
              }
              th { 
                background-color: #f2f2f2; 
                font-weight: bold; 
              }
              tr:nth-child(even) { 
                background-color: #f9f9f9; 
              }
              .footer { 
                margin-top: 20px; 
                font-size: 10px; 
                color: #666; 
              }
              .subscriber-name { 
                font-family: 'Bamini', Arial, sans-serif; 
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title">Payment Collection Report</div>
              <div class="subtitle">Report Period: ${formatDate(
                filters.fromDate
              )} to ${formatDate(filters.toDate)}</div>
              ${
                filters.area || filters.street || filters.code
                  ? `
                <div class="filters">
                  Filters Applied: ${[
                    filters.area && `Area: ${filters.area}`,
                    filters.street && `Street: ${filters.street}`,
                    filters.code && `Code: ${filters.code}`,
                    filters.payment_method &&
                      filters.payment_method !== "all" &&
                      `Payment Method: ${filters.payment_method}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              `
                  : ""
              }
              <div class="subtitle">Total Payments: ${totalCount}</div>
            </div>
            
            <table>
              <thead>
                <tr>
                  ${headers.map((header) => `<th>${header}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${data
                  .map(
                    (row) => `
                  <tr>
                    ${row
                      .map(
                        (cell, index) => `
                      <td ${/subscriber name/i.test(headers[index] || "") ? 'class="subscriber-name"' : ""}>${
                          cell || ""
                        }</td>
                    `
                      )
                      .join("")}
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
            
            <div class="footer">
              Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
            </div>
          </body>
        </html>
      `;

      // Create a new window and print
      const printWindow = window.open("", "_blank");
      printWindow.document.write(htmlContent);
      printWindow.document.close();

      // Wait for content to load then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
          printWindow.close();
        }, 250);
      };

      console.log(`Generated PDF for ${totalCount} payments`);
    } catch (error) {
      console.error("Error creating PDF:", error);
      throw error;
    }
  };

  // Export subscriber timeline report in multiple formats
  const exportSubscriberTimelineReport = async (filters, format = "csv") => {
    try {
      if (!filters.code) {
        alert("Please select a subscriber code to export timeline.");
        return;
      }

      const timeline = await DatabaseService.getSubscriberTimeline(
        filters.code
      );

      if (!timeline || !timeline.timeline || timeline.timeline.length === 0) {
        alert("No timeline data found for the selected subscriber.");
        return;
      }

      // Prepare export data
      const subscriber = timeline.subscriber;
      const events = timeline.timeline;
      const summary = timeline.summary;

      // Prepare CSV data
      const csvHeaders = [
        "Event #",
        "Date",
        "Time",
        "Event Type",
        "Title",
        "Description",
        "Details",
      ];

      const csvData = events.map((event, index) => {
        const eventDate = new Date(event.date);
        let detailsText = "";

        // Format details based on event type
        if (event.details) {
          switch (event.type) {
            case "account_created":
              detailsText = `Opening Balance: ₹${
                event.details.opening_balance || 0
              }, Subscription: ₹${event.details.subscription_amount || 0}`;
              break;
            case "bill_generated":
              detailsText = `Bill ID: #${event.details.bill_id}, Amount: ₹${
                event.details.amount
              }, Due: ${formatDate(
                event.details.due_date
              )}, Status: ${event.details.status?.toUpperCase()}`;
              break;
            case "payment_received":
              detailsText = `Payment ID: #${
                event.details.payment_id
              }, Amount: ₹${
                event.details.amount
              }, Method: ${event.details.payment_method?.toUpperCase()}`;
              if (event.details.notes)
                detailsText += `, Notes: ${event.details.notes}`;
              break;
            case "connection_activated":
            case "connection_deactivated":
              detailsText = `Reason: ${event.details.reason}, Performed by: ${event.details.performed_by}, State: ${event.details.previous_state} → ${event.details.new_state}`;
              if (event.details.notes)
                detailsText += `, Notes: ${event.details.notes}`;
              break;
            default:
              detailsText = JSON.stringify(event.details);
              break;
          }
        }

        return [
          index + 1,
          eventDate.toLocaleDateString(),
          eventDate.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          event.type.replace("_", " ").toUpperCase(),
          event.title,
          event.description,
          detailsText,
        ];
      });

      // Export in the requested format
      if (format === "csv") {
        await exportSubscriberTimelineAsCSV(
          csvHeaders,
          csvData,
          subscriber,
          summary
        );
      } else if (format === "word") {
        await exportSubscriberTimelineAsWord(
          csvHeaders,
          csvData,
          subscriber,
          summary
        );
      } else if (format === "pdf") {
        await exportSubscriberTimelineAsPDF(
          csvHeaders,
          csvData,
          subscriber,
          summary
        );
      } else {
        throw new Error(`Unsupported format: ${format}`);
      }
    } catch (error) {
      console.error("Error exporting subscriber timeline:", error);
      throw error;
    }
  };

  // Export subscriber timeline as CSV
  const exportSubscriberTimelineAsCSV = async (
    headers,
    data,
    subscriber,
    summary
  ) => {
    const csvContent = [
      `"Subscriber Timeline Report"`,
      `"Subscriber: ${subscriber.subscriber_name}"`,
      `"Code: ${subscriber.subscriber_code}"`,
      `"Area: ${subscriber.area} - ${subscriber.street}"`,
      `"Report Generated: ${new Date().toLocaleString()}"`,
      `""`, // Empty row
      `"Summary Statistics:"`,
      `"Total Events: ${summary.total_events}"`,
      `"Total Bills: ${summary.total_bills}"`,
      `"Total Payments: ${summary.total_payments}"`,
      `"Total Paid: ₹${parseFloat(summary.total_paid || 0).toFixed(2)}"`,
      `"Current Balance: ₹${parseFloat(summary.current_balance || 0).toFixed(2)}"`,
      `""`, // Empty row
      headers.join(","),
      ...data.map((row) => row.map((field) => `"${field}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    const filename = `subscriber_timeline_${subscriber.subscriber_code}_${getLocalDateString()}.csv`;
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
      URL.revokeObjectURL(url);

    console.log(`Exported subscriber timeline to ${filename}`);
  };

  // Export subscriber timeline as Word document
  const exportSubscriberTimelineAsWord = async (headers, data, subscriber, summary) => {
    await exportTableToDocx({
      title: "Subscriber Timeline Report",
      subtitle: `Subscriber Code: ${subscriber.subscriber_code}`,
      metaLines: [
        `Area: ${subscriber.area || "N/A"} | Street: ${subscriber.street || "N/A"} | Box No: ${subscriber.box_no || "N/A"}`,
        `Total Bills: ${summary?.total_bills || 0} | Total Payments: ${summary?.total_payments || 0} | Balance: Rs.${parseFloat(subscriber.opening_balance || 0).toFixed(2)}`,
      ],
      headers,
      rows: data,
      columnOptions: headers.map((h) => ({
        font: "Calibri",
        align: /amount|balance/i.test(h) ? "right" : "left",
      })),
      fileName: `subscriber_timeline_${subscriber.subscriber_code}_${getLocalDateString()}.docx`,
    });
  };

  // Export subscriber timeline as PDF
  const exportSubscriberTimelineAsPDF = async (
    headers,
    data,
    subscriber,
    summary
  ) => {
    try {
      const htmlContent = `
        <html>
          <head>
            <title>Subscriber Timeline Report</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                margin: 20px; 
                font-size: 12px;
              }
              .header { 
                text-align: center; 
                margin-bottom: 20px; 
              }
              .title { 
                font-size: 18px; 
                font-weight: bold; 
                margin-bottom: 10px; 
              }
              .subscriber-info {
                background-color: #f8f9fa;
                padding: 15px;
                margin-bottom: 20px;
                border-radius: 5px;
              }
              .subscriber-name {
                font-size: 16px;
                font-weight: bold;
                color: #2563eb;
                font-family: 'Bamini', Arial, sans-serif;
              }
              .summary-stats {
                display: flex;
                justify-content: space-around;
                margin-bottom: 20px;
              }
              .stat-box {
                text-align: center;
                padding: 10px;
              }
              .stat-value {
                font-size: 14px;
                font-weight: bold;
                color: #1e40af;
              }
              .stat-label {
                font-size: 10px;
                color: #64748b;
              }
              table { 
                width: 100%; 
                border-collapse: collapse; 
                margin-bottom: 20px; 
                font-size: 10px;
              }
              th, td { 
                border: 1px solid #ddd; 
                padding: 6px; 
                text-align: left; 
              }
              th { 
                background-color: #f2f2f2; 
                font-weight: bold; 
              }
              tr:nth-child(even) { 
                background-color: #f9f9f9; 
              }
              .event-type {
                font-weight: bold;
                text-transform: uppercase;
              }
              .footer { 
                margin-top: 20px; 
                font-size: 10px; 
                color: #666; 
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title">Subscriber Timeline Report</div>
            </div>
            
            <div class="subscriber-info">
              <div class="subscriber-name">${subscriber.subscriber_name}</div>
              <p><strong>Code:</strong> ${
                subscriber.subscriber_code
              } | <strong>Location:</strong> ${subscriber.area} - ${
        subscriber.street
      }</p>
              <p><strong>Status:</strong> ${
                subscriber.account_state === 1 ? "Active" : "Inactive"
              } Account, ${
        subscriber.connection_state === 1 ? "Connected" : "Disconnected"
      } Service</p>
            </div>

            <div class="summary-stats">
              <div class="stat-box">
                <div class="stat-value">${summary.total_events}</div>
                <div class="stat-label">Events</div>
              </div>
              <div class="stat-box">
                <div class="stat-value">${summary.total_bills}</div>
                <div class="stat-label">Bills</div>
              </div>
              <div class="stat-box">
                <div class="stat-value">${summary.total_payments}</div>
                <div class="stat-label">Payments</div>
              </div>
              <div class="stat-box">
                <div class="stat-value">₹${parseFloat(summary.total_paid || 0).toFixed(2)}</div>
                <div class="stat-label">Total Paid</div>
              </div>
              <div class="stat-box">
                <div class="stat-value">₹${parseFloat(summary.current_balance || 0).toFixed(2)}</div>
                <div class="stat-label">Balance</div>
              </div>
            </div>
            
            <h3>Chronological Timeline</h3>
            <table>
              <thead>
                <tr>
                  ${headers.map((header) => `<th>${header}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${data
                  .map(
                    (row) => `
                  <tr>
                    ${row
                      .map(
                        (cell, index) => `
                      <td ${index === 3 ? 'class="event-type"' : ""}>${
                          cell || ""
                        }</td>
                    `
                      )
                      .join("")}
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
            
            <div class="footer">
              Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
            </div>
          </body>
        </html>
      `;

      // Create a new window and print
      const printWindow = window.open("", "_blank");
      printWindow.document.write(htmlContent);
      printWindow.document.close();

      // Wait for content to load then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
          printWindow.close();
        }, 250);
      };

      console.log(
        `Generated PDF for subscriber ${subscriber.subscriber_code} timeline`
      );
    } catch (error) {
      console.error("Error creating PDF:", error);
      throw error;
    }
  };

export {
  exportBillingReport,
  exportConnectionReport,
  exportPaymentReport,
  exportSubscriberTimelineReport,
};