import React from "react";
import { DatabaseService } from "../../services/databaseService";

const SubscriberReports = ({ filters, loading, data, formatDate }) => {
  const [timelineLoading, setTimelineLoading] = React.useState(false);
  const [timelineData, setTimelineData] = React.useState(null);

  // Fetch timeline data when subscriber code changes in filters
  React.useEffect(() => {
    const fetchTimeline = async () => {
      if (filters.code && filters.code.trim().length > 0) {
        setTimelineLoading(true);
        try {
          const timeline = await DatabaseService.getSubscriberTimeline(
            filters.code
          );
          setTimelineData(timeline);
        } catch (error) {
          console.error("Error fetching subscriber timeline:", error);
          setTimelineData(null);
        } finally {
          setTimelineLoading(false);
        }
      } else {
        setTimelineData(null);
      }
    };

    fetchTimeline();
  }, [filters.code]);

  // Format currency
  const formatCurrency = (amount) => {
    return `₹${parseFloat(amount || 0).toFixed(2)}`;
  };

  // Get event icon and color
  const getEventIcon = (type) => {
    switch (type) {
      case "account_created":
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
          ),
          color: "bg-blue-100 text-blue-600",
        };
      case "bill_generated":
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          ),
          color: "bg-yellow-100 text-yellow-600",
        };
      case "payment_received":
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          ),
          color: "bg-green-100 text-green-600",
        };
      case "connection_activated":
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ),
          color: "bg-green-100 text-green-600",
        };
      case "connection_deactivated":
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ),
          color: "bg-red-100 text-red-600",
        };
      default:
        return {
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ),
          color: "bg-gray-100 text-gray-600",
        };
    }
  };

  return (
    <div className="h-full flex flex-col space-y-5">
      {/* Header */}
      <div className="ads-panel p-5 flex-shrink-0">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-base font-bold" style={{ color: "var(--ds-text)" }}>
            Subscriber Timeline Report
          </h3>
          <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
            {filters.code ? (
              <span className="ads-lozenge ads-lozenge-info ads-tabular">
                Timeline: {filters.code}
              </span>
            ) : (
              "Enter a subscriber code above to view complete history"
            )}
          </div>
        </div>

        {/* Instructions */}
        {!filters.code && (
          <div className="mt-4 ads-section-message ads-section-message-info flex-col gap-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--ds-text-accent-blue)" }}>
              How to use Subscriber Timeline
            </h4>
            <div className="text-xs space-y-1" style={{ color: "var(--ds-text-subtle)" }}>
              <p>1. Enter a <strong>Subscriber Code</strong> in the filter bar above (e.g., <code>1-7</code>).</p>
              <p>2. View the complete chronological history: Account creation, Bills generated, Payments received, and Connection changes.</p>
            </div>
          </div>
        )}
      </div>

      {/* Loading State */}
      {timelineLoading && (
        <div className="ads-panel p-6">
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-8 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
            ))}
          </div>
        </div>
      )}

      {/* Timeline Content */}
      {timelineData && !timelineLoading && (
        <div className="space-y-5">
          {/* Subscriber Info Header */}
          {timelineData.subscriber && (
            <div className="ads-panel p-5">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h2
                    className="text-xl font-bold subscriber-name"
                    style={{ color: "var(--ds-text)" }}
                  >
                    {timelineData.subscriber.subscriber_name}
                  </h2>
                  <p className="text-sm mt-0.5" style={{ color: "var(--ds-text-subtle)" }}>
                    {timelineData.subscriber.area} · {timelineData.subscriber.street}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtlest)" }}>
                    Account created: {formatDate(timelineData.subscriber.created_on)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold ads-tabular" style={{ color: "var(--ds-text-brand)" }}>
                    {timelineData.subscriber.subscriber_code}
                  </p>
                  <div className="flex items-center justify-end gap-2 mt-2 flex-wrap">
                    <span
                      className={`ads-lozenge ${
                        timelineData.subscriber.billing_type === "prepaid"
                          ? "ads-lozenge-purple"
                          : "ads-lozenge-info"
                      }`}
                    >
                      {timelineData.subscriber.billing_type === "prepaid" ? "Prepaid" : "Postpaid"}
                    </span>
                    <span
                      className={`ads-lozenge ${
                        timelineData.subscriber.account_state === 1
                          ? "ads-lozenge-success"
                          : "ads-lozenge-neutral"
                      }`}
                    >
                      {timelineData.subscriber.account_state === 1
                        ? "Active Account"
                        : "Inactive Account"}
                    </span>
                    <span
                      className={`ads-lozenge ${
                        timelineData.subscriber.connection_state === 1
                          ? "ads-lozenge-success"
                          : "ads-lozenge-danger"
                      }`}
                    >
                      {timelineData.subscriber.connection_state === 1
                        ? "Connected"
                        : "Disconnected"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Summary Statistics */}
          {timelineData.summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
              {[
                { label: "Total Events", value: timelineData.summary.total_events, dot: "var(--ads-blue)", color: "var(--ds-text)" },
                { label: "Bills Generated", value: timelineData.summary.total_bills, dot: "var(--ads-amber)", color: "var(--ds-text)" },
                { label: "Payments Made", value: timelineData.summary.total_payments, dot: "var(--ads-lime)", color: "var(--ds-text)" },
                { label: "Total Paid", value: formatCurrency(timelineData.summary.total_paid), dot: "var(--ads-teal)", color: "var(--ds-text-accent-green)" },
                {
                  label: "Current Balance",
                  value: formatCurrency(timelineData.summary.current_balance),
                  dot: timelineData.summary.current_balance > 0 ? "var(--ads-coral)" : "var(--ads-lime)",
                  color: timelineData.summary.current_balance > 0 ? "var(--ds-text-accent-red)" : "var(--ds-text-accent-green)",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-4 rounded-xl"
                  style={{
                    backgroundColor: "var(--ds-surface-raised)",
                    border: "1px solid var(--ds-border)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: kpi.dot }} />
                    <span className="text-xs font-semibold" style={{ color: "var(--ds-text-subtle)" }}>
                      {kpi.label}
                    </span>
                  </div>
                  <p className="text-xl font-bold ads-tabular mt-2" style={{ color: kpi.color }}>
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Timeline */}
          {timelineData.timeline && timelineData.timeline.length > 0 ? (
            <div className="ads-panel flex flex-col flex-1 min-h-0">
              <div className="ads-panel-header flex-shrink-0">
                <h3 className="ads-panel-title">Chronological Timeline</h3>
                <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                  {timelineData.timeline.length} events
                </span>
              </div>

              <div className="p-6 flex-1 overflow-y-auto">
                {/* Scrollable Timeline Container */}
                <div
                  className="h-full overflow-y-auto pr-2"
                  style={{ scrollbarWidth: "thin" }}
                >
                  <div className="flow-root">
                    <ul className="-mb-8">
                      {timelineData.timeline.map((event, index) => {
                        const isLast =
                          index === timelineData.timeline.length - 1;
                        const eventStyle = getEventIcon(event.type);

                        return (
                          <li key={index}>
                            <div className="relative pb-8">
                              {!isLast && (
                                <span className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200" />
                              )}

                              <div className="relative flex space-x-3">
                                <div className="flex-shrink-0">
                                  <span
                                    className={`h-8 w-8 rounded-full flex items-center justify-center ring-8 ring-white ${eventStyle.color}`}
                                  >
                                    {eventStyle.icon}
                                  </span>
                                </div>

                                <div className="flex-1 min-w-0 pt-1.5">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-semibold truncate" style={{ color: "var(--ds-text)" }}>
                                        {event.title}
                                      </p>
                                      <p className="text-sm mt-1" style={{ color: "var(--ds-text-subtle)" }}>
                                        {event.description}
                                      </p>
                                    </div>
                                    <div className="flex-shrink-0 text-right ml-4 text-sm ads-tabular" style={{ color: "var(--ds-text-subtlest)" }}>
                                      <time
                                        dateTime={event.date}
                                        className="whitespace-nowrap"
                                      >
                                        {formatDate(event.date)}
                                      </time>
                                      <p className="text-xs whitespace-nowrap">
                                        {(() => {
                                          const d = new Date(event.date);
                                          return Number.isNaN(d.getTime())
                                            ? "—"
                                            : d.toLocaleTimeString("en-US", {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                              });
                                        })()}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Event Details */}
                                  {event.details && (
                                    <div
                                      className="mt-3 rounded-lg p-3"
                                      style={{
                                        backgroundColor: "var(--ds-surface-sunken)",
                                        border: "1px solid var(--ds-border)",
                                        color: "var(--ds-text)",
                                      }}
                                    >
                                      {event.type === "account_created" && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                          <div>
                                            <span className="font-medium">
                                              Opening Balance:
                                            </span>{" "}
                                            {formatCurrency(
                                              event.details.opening_balance
                                            )}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Subscription:
                                            </span>{" "}
                                            {formatCurrency(
                                              event.details.subscription_amount
                                            )}
                                          </div>
                                        </div>
                                      )}

                                      {event.type === "bill_generated" && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                          <div>
                                            <span className="font-medium">
                                              Bill ID:
                                            </span>{" "}
                                            #{event.details.bill_id}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Amount:
                                            </span>{" "}
                                            {formatCurrency(
                                              event.details.amount
                                            )}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Due Date:
                                            </span>{" "}
                                            {formatDate(event.details.due_date)}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Status:
                                            </span>
                                            <span
                                              className={`ml-2 px-2 py-1 rounded-full text-xs ${
                                                event.details.status === "paid"
                                                  ? "bg-green-100 text-green-800"
                                                  : event.details.status ===
                                                    "overdue"
                                                  ? "bg-red-100 text-red-800"
                                                  : "bg-yellow-100 text-yellow-800"
                                              }`}
                                            >
                                              {event.details.status?.toUpperCase()}
                                            </span>
                                          </div>
                                        </div>
                                      )}

                                      {event.type === "payment_received" && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                          <div>
                                            <span className="font-medium">
                                              Payment ID:
                                            </span>{" "}
                                            #{event.details.payment_id}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Amount:
                                            </span>{" "}
                                            {formatCurrency(
                                              event.details.amount
                                            )}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Method:
                                            </span>{" "}
                                            {event.details.payment_method?.toUpperCase()}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Status:
                                            </span>{" "}
                                            {event.details.payment_status?.toUpperCase()}
                                          </div>
                                          {event.details.notes && (
                                            <div className="col-span-1 md:col-span-2">
                                              <span className="font-medium">
                                                Notes:
                                              </span>
                                              <span className="ml-1 break-words">
                                                {event.details.notes}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      )}

                                      {(event.type === "connection_activated" ||
                                        event.type ===
                                          "connection_deactivated") && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                          <div>
                                            <span className="font-medium">
                                              Reason:
                                            </span>{" "}
                                            {event.details.reason}
                                          </div>
                                          <div>
                                            <span className="font-medium">
                                              Performed By:
                                            </span>{" "}
                                            {event.details.performed_by}
                                          </div>
                                          <div className="col-span-1 md:col-span-2">
                                            <span className="font-medium">
                                              State Change:
                                            </span>{" "}
                                            {event.details.previous_state} →{" "}
                                            {event.details.new_state}
                                          </div>
                                          {event.details.notes && (
                                            <div className="col-span-1 md:col-span-2">
                                              <span className="font-medium">
                                                Notes:
                                              </span>
                                              <span className="ml-1 break-words">
                                                {event.details.notes}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>

                {/* Timeline Footer */}
                {timelineData.timeline.length > 10 && (
                  <div className="mt-4 pt-4 border-t border-gray-200 text-center">
                    <p className="text-sm text-gray-500">
                      Timeline shows {timelineData.timeline.length} events in
                      chronological order
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Scroll above to see all events
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : timelineData &&
            timelineData.timeline &&
            timelineData.timeline.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-8 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto mb-4 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
              </div>
              <p className="text-gray-500">
                No timeline events found for this subscriber.
              </p>
              <p className="text-sm text-gray-400 mt-1">
                The subscriber may be newly created or have no recorded
                activities.
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* No Data State */}
      {!timelineData &&
        !timelineLoading &&
        (!filters.code || filters.code.length === 0) && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <p className="text-gray-500 text-lg">
              Enter a subscriber code to view timeline
            </p>
            <p className="text-sm text-gray-400 mt-1">
              Search and select a subscriber to see their complete chronological
              history.
            </p>
          </div>
        )}

      {/* Subscriber Not Found State */}
      {timelineData &&
        !timelineData.subscriber &&
        !timelineLoading &&
        filters.code &&
        filters.code.length > 0 && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full mx-auto mb-4 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>
            <p className="text-gray-500 text-lg">Subscriber not found</p>
            <p className="text-sm text-gray-400 mt-1">
              No subscriber found with code "{filters.code}". Please check the
              code and try again.
            </p>
          </div>
        )}
    </div>
  );
};

export default SubscriberReports;
