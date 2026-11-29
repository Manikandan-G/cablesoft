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
    <div className="h-full flex flex-col space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Subscriber Timeline Report</h3>
          <div className="text-sm text-gray-500">
            {filters.code ? (
              <span className="text-blue-600 font-medium">
                Showing timeline for: {filters.code}
              </span>
            ) : (
              "Enter subscriber code in filter to view complete history"
            )}
          </div>
        </div>

        {/* Instructions */}
        {!filters.code && (
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg
                  className="w-5 h-5 text-blue-400 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <h4 className="text-sm font-medium text-blue-800">
                  How to use Subscriber Timeline
                </h4>
                <div className="mt-2 text-sm text-blue-700">
                  <p>
                    1. Use the <strong>"Subscriber Code"</strong> filter above
                    to enter a subscriber code (e.g., 1-123)
                  </p>
                  <p>
                    2. The complete chronological timeline will appear showing
                    all activities from account creation to present
                  </p>
                  <p>
                    3. Timeline includes: Account creation, Bills generated,
                    Payments received, Connection changes
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Loading State */}
      {timelineLoading && (
        <div className="bg-white rounded-lg shadow p-8">
          <div className="animate-pulse flex space-x-4">
            <div className="rounded-full bg-gray-200 h-10 w-10"></div>
            <div className="flex-1 space-y-2 py-1">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="space-y-2">
                <div className="h-4 bg-gray-200 rounded"></div>
                <div className="h-4 bg-gray-200 rounded w-5/6"></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Timeline Content */}
      {timelineData && !timelineLoading && (
        <div className="space-y-6">
          {/* Subscriber Info Header */}
          {timelineData.subscriber && (
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2
                    className="text-xl font-bold subscriber-name"
                  >
                    {timelineData.subscriber.subscriber_name}
                  </h2>
                  <p className="text-gray-600">
                    {timelineData.subscriber.area} -{" "}
                    {timelineData.subscriber.street}
                  </p>
                  <p className="text-sm text-gray-500">
                    Account created:{" "}
                    {formatDate(timelineData.subscriber.created_on)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-blue-600 font-mono">
                    {timelineData.subscriber.subscriber_code}
                  </p>
                  <div className="flex items-center space-x-2 mt-2">
                    <span
                      className={`px-3 py-1 rounded-full text-sm ${
                        timelineData.subscriber.account_state === 1
                          ? "bg-green-100 text-green-800"
                          : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {timelineData.subscriber.account_state === 1
                        ? "Active Account"
                        : "Inactive Account"}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-sm ${
                        timelineData.subscriber.connection_state === 1
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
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
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-blue-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">
                      Total Events
                    </p>
                    <p className="text-2xl font-semibold text-gray-900">
                      {timelineData.summary.total_events}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-yellow-600"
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
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">
                      Bills Generated
                    </p>
                    <p className="text-2xl font-semibold text-gray-900">
                      {timelineData.summary.total_bills}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-green-600"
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
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">
                      Payments Made
                    </p>
                    <p className="text-2xl font-semibold text-gray-900">
                      {timelineData.summary.total_payments}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-green-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">
                      Total Paid
                    </p>
                    <p className="text-2xl font-semibold text-gray-900">
                      {formatCurrency(timelineData.summary.total_paid)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-indigo-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">
                      Current Balance
                    </p>
                    <p
                      className={`text-2xl font-semibold ${
                        timelineData.summary.current_balance > 0
                          ? "text-red-600"
                          : "text-green-600"
                      }`}
                    >
                      {formatCurrency(timelineData.summary.current_balance)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Timeline */}
          {timelineData.timeline && timelineData.timeline.length > 0 ? (
            <div className="bg-white rounded-lg shadow flex flex-col flex-1 min-h-0">
              <div className="px-6 py-4 border-b border-gray-200 flex-shrink-0">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Chronological Timeline
                  </h3>
                  <div className="text-sm text-gray-500">
                    {timelineData.timeline.length} events total
                  </div>
                </div>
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
                                      <p className="text-sm font-medium text-gray-900 truncate">
                                        {event.title}
                                      </p>
                                      <p className="text-sm text-gray-600 mt-1">
                                        {event.description}
                                      </p>
                                    </div>
                                    <div className="flex-shrink-0 text-right ml-4 text-sm text-gray-500">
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
                                    <div className="mt-3 bg-gray-50 rounded-lg p-3">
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
