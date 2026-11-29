import React, { useState, useEffect, useCallback, useRef } from "react";
import ReportsFilterHeader from "../components/common/ReportsFilterHeader";
import { DatabaseService } from "../services/databaseService";
import SubscriberReports from "./reports/SubscriberReports";
import SubscriberDirectoryReport from "./reports/SubscriberDirectoryReport";
import BillingReports from "./reports/BillingReports";
import ConnectionReports from "./reports/ConnectionReports";
import PaymentReports from "./reports/PaymentReports";
import { formatDate } from "./reports/reportUtils";

const fetchSubscriberDirectoryData = async () => {
  try {
    const [activeAccounts, deactivatedAccounts] = await Promise.all([
      DatabaseService.getAllSubscribers(1),
      DatabaseService.getAllSubscribers(0),
    ]);
    return {
      type: "subscriber-report",
      data: [...(activeAccounts || []), ...(deactivatedAccounts || [])],
      summary: {},
    };
  } catch (error) {
    console.error("Error in fetchSubscriberDirectoryData:", error);
    return { type: "subscriber-report", data: [], summary: {} };
  }
};

const fetchSubscriberReportData = async () => ({
  type: "subscribers",
  data: null,
  summary: {},
  message: "Enter a subscriber code to view timeline",
});

const fetchBillingReportData = async (filters) => {
  try {
    if (!filters.fromDate || !filters.toDate) {
      return { type: "billing", data: [], summary: {} };
    }

    const billFilters = {
      area: filters.area,
      street: filters.street,
      code: filters.code,
      status: "all",
    };

    const [bills, summaryData] = await Promise.all([
      DatabaseService.getBillsByDateRange(
        filters.fromDate,
        filters.toDate,
        billFilters
      ),
      DatabaseService.getBillingSummary(
        filters.fromDate,
        filters.toDate,
        billFilters
      ),
    ]);

    return {
      type: "billing",
      data: bills || [],
      summary: summaryData || {},
    };
  } catch (error) {
    console.error("Error in fetchBillingReportData:", error);
    return { type: "billing", data: [], summary: {} };
  }
};

const fetchConnectionReportData = async (filters) => {
  try {
    const data = await DatabaseService.getConnectionActivityByDate(
      filters.fromDate,
      filters.toDate,
      null,
      1000
    );

    let filteredData = data || [];
    if (filters.code) {
      filteredData = filteredData.filter((item) =>
        `${item.street_id}-${item.connection_id}`.includes(filters.code)
      );
    }
    if (filters.area) {
      filteredData = filteredData.filter((item) => item.area === filters.area);
    }
    if (filters.street) {
      filteredData = filteredData.filter((item) => item.street === filters.street);
    }

    let activations = 0;
    let deactivations = 0;
    for (const item of filteredData) {
      if (item.activity_type === "activate") activations++;
      else if (item.activity_type === "deactivate") deactivations++;
    }

    return {
      type: "connections",
      data: filteredData,
      summary: {
        total: filteredData.length,
        activations,
        deactivations,
      },
    };
  } catch (error) {
    console.error("Error fetching connection data:", error);
    return { type: "connections", data: [], summary: {} };
  }
};

const fetchPaymentReportData = async (filters) => {
  try {
    if (!filters.fromDate || !filters.toDate) {
      return {
        type: "payments",
        data: [],
        summary: {},
        dailyCollections: [],
        methodStats: [],
      };
    }

    const paymentFilters = {
      area: filters.area,
      street: filters.street,
      code: filters.code,
      payment_method: filters.payment_method || "all",
    };

    const [payments, summary, dailyCollections, methodStats] =
      await Promise.all([
        DatabaseService.getPaymentsByDateRange(
          filters.fromDate,
          filters.toDate,
          paymentFilters
        ),
        DatabaseService.getPaymentsSummary(
          filters.fromDate,
          filters.toDate,
          paymentFilters
        ),
        DatabaseService.getDailyPaymentCollections(
          filters.fromDate,
          filters.toDate,
          paymentFilters
        ),
        DatabaseService.getPaymentMethodStats(
          filters.fromDate,
          filters.toDate,
          paymentFilters
        ),
      ]);

    return {
      type: "payments",
      data: payments || [],
      summary: summary || {},
      dailyCollections: dailyCollections || [],
      methodStats: methodStats || [],
    };
  } catch (error) {
    console.error("Error in fetchPaymentReportData:", error);
    return {
      type: "payments",
      data: [],
      summary: {},
      dailyCollections: [],
      methodStats: [],
    };
  }
};

const ReportsPage = ({
  currentSubmenu = "subscribers",
  areas = [],
  streets = [],
}) => {
  const [filters, setFilters] = useState({
    code: "",
    area: "",
    street: "",
    fromDate: "",
    toDate: "",
  });
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [hiddenColumnsByReport, setHiddenColumnsByReport] = useState({
    billing: new Set(),
    payments: new Set(),
    connections: new Set(),
  });
  const fetchIdRef = useRef(0);

  const handleToggleReportColumn = useCallback((reportKey, colKey) => {
    setHiddenColumnsByReport((prev) => {
      const nextSet = new Set(prev[reportKey] || []);
      if (nextSet.has(colKey)) nextSet.delete(colKey);
      else nextSet.add(colKey);
      return { ...prev, [reportKey]: nextSet };
    });
  }, []);

  const handleShowAllReportColumns = useCallback((reportKey) => {
    setHiddenColumnsByReport((prev) => ({
      ...prev,
      [reportKey]: new Set(),
    }));
  }, []);

  const fetchReportData = useCallback(async (submenu, currentFilters) => {
    const fetchId = ++fetchIdRef.current;
    setLoading(true);

    try {
      let data = null;
      switch (submenu) {
        case "subscriber-report":
          data = await fetchSubscriberDirectoryData();
          break;
        case "subscribers":
          data = await fetchSubscriberReportData();
          break;
        case "billing":
          data = await fetchBillingReportData(currentFilters);
          break;
        case "connections":
          data = await fetchConnectionReportData(currentFilters);
          break;
        case "payments":
          data = await fetchPaymentReportData(currentFilters);
          break;
        default:
          break;
      }

      // Guard against out-of-order responses from earlier requests
      if (fetchId === fetchIdRef.current) {
        setReportData(data);
      }
    } catch (error) {
      console.error("Error fetching report data:", error);
    } finally {
      if (fetchId === fetchIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Lazily load export module only when user triggers an export
  const handleExport = useCallback(
    async (currentFilters, format = "csv") => {
      try {
        setLoading(true);
        const {
          exportBillingReport,
          exportConnectionReport,
          exportPaymentReport,
          exportSubscriberTimelineReport,
        } = await import("./reports/reportExports");

        if (currentSubmenu === "billing") {
          await exportBillingReport(
            currentFilters,
            format,
            Array.from(hiddenColumnsByReport.billing || [])
          );
        } else if (currentSubmenu === "connections") {
          await exportConnectionReport(
            currentFilters,
            format,
            Array.from(hiddenColumnsByReport.connections || [])
          );
        } else if (currentSubmenu === "payments") {
          await exportPaymentReport(
            currentFilters,
            format,
            Array.from(hiddenColumnsByReport.payments || [])
          );
        } else if (currentSubmenu === "subscribers") {
          await exportSubscriberTimelineReport(currentFilters, format);
        }
      } catch (error) {
        console.error("Export error:", error);
        alert("Failed to export data. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [currentSubmenu, hiddenColumnsByReport]
  );

  const handleFiltersChange = useCallback(
    (newFilters, action, format) => {
      if (action === "export") {
        handleExport(newFilters, format);
        return;
      }
      setFilters(newFilters);
    },
    [handleExport]
  );

  // Single unified effect driven by submenu + filters (eliminates duplicate initial fetches & race conditions)
  useEffect(() => {
    if (currentSubmenu === "subscriber-report") {
      fetchReportData("subscriber-report", filters);
    } else if (filters.fromDate && filters.toDate) {
      fetchReportData(currentSubmenu, filters);
    }
  }, [currentSubmenu, filters, fetchReportData]);

  const getPageTitle = () => {
    switch (currentSubmenu) {
      case "subscriber-report":
        return "Subscriber Report";
      case "subscribers":
        return "Subscriber Reports";
      case "billing":
        return "Billing Reports";
      case "connections":
        return "Connection Activity Reports";
      case "payments":
        return "Payment Reports";
      default:
        return "Reports";
    }
  };

  const renderReportContent = () => {
    const commonProps = { filters, loading, data: reportData, formatDate };

    switch (currentSubmenu) {
      case "subscriber-report":
        return (
          <SubscriberDirectoryReport
            loading={loading}
            data={reportData}
            areas={areas}
            streets={streets}
            onRefresh={() => fetchReportData("subscriber-report", filters)}
          />
        );
      case "subscribers":
        return <SubscriberReports {...commonProps} />;
      case "billing":
        return (
          <BillingReports
            {...commonProps}
            hiddenColumns={hiddenColumnsByReport.billing}
            onToggleColumn={(key) => handleToggleReportColumn("billing", key)}
            onShowAllColumns={() => handleShowAllReportColumns("billing")}
          />
        );
      case "connections":
        return (
          <ConnectionReports
            {...commonProps}
            hiddenColumns={hiddenColumnsByReport.connections}
            onToggleColumn={(key) => handleToggleReportColumn("connections", key)}
            onShowAllColumns={() => handleShowAllReportColumns("connections")}
          />
        );
      case "payments":
        return (
          <PaymentReports
            {...commonProps}
            hiddenColumns={hiddenColumnsByReport.payments}
            onToggleColumn={(key) => handleToggleReportColumn("payments", key)}
            onShowAllColumns={() => handleShowAllReportColumns("payments")}
          />
        );
      default:
        return <SubscriberReports {...commonProps} />;
    }
  };

  const isDirectoryReport = currentSubmenu === "subscriber-report";

  return (
    <div
      className={`ads-page ${isDirectoryReport ? "p-0" : "p-3.5 sm:p-5 lg:p-6"}`}
      style={{ backgroundColor: "var(--ds-surface)" }}
    >
      {!isDirectoryReport && (
        <div className="flex-shrink-0">
          <ReportsFilterHeader
            title={getPageTitle()}
            onFiltersChange={handleFiltersChange}
            areas={areas}
            streets={streets}
            loading={loading}
            showExport={true}
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-5 min-w-0">
        {renderReportContent()}
      </div>
    </div>
  );
};

export default ReportsPage;
