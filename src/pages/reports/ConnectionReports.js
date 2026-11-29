import React, { useState, useMemo } from "react";
import ColumnVisibilityDropdown from "../../components/common/ColumnVisibilityDropdown";

const CONNECTION_REPORT_COLUMNS = [
  { key: "status", label: "Status" },
  { key: "subscriber", label: "Subscriber" },
  { key: "code", label: "Code" },
  { key: "location", label: "Area & Street" },
  { key: "reason", label: "Reason" },
  { key: "date", label: "Date & Time" },
];

const ConnectionReports = ({
  filters,
  loading,
  data,
  formatDate,
  hiddenColumns = new Set(),
  onToggleColumn,
  onShowAllColumns,
}) => {
  const connectionData = useMemo(() => data?.data || [], [data]);
  const summary = data?.summary || {};
  const isVisible = (key) => !(hiddenColumns && hiddenColumns.has(key));

  const { activatedConnections, deactivatedConnections } = useMemo(() => {
    const activated = [];
    const deactivated = [];
    for (const item of connectionData) {
      if (item.activity_type === "activate") activated.push(item);
      else if (item.activity_type === "deactivate") deactivated.push(item);
    }
    return { activatedConnections: activated, deactivatedConnections: deactivated };
  }, [connectionData]);

  const [viewType, setViewType] = useState("all");

  const dataToShow = useMemo(() => {
    switch (viewType) {
      case "activated":
        return activatedConnections;
      case "deactivated":
        return deactivatedConnections;
      default:
        return connectionData;
    }
  }, [viewType, activatedConnections, deactivatedConnections, connectionData]);

  const kpis = [
    { id: "all", label: "Total Activities", value: summary.total || 0, dot: "var(--ads-blue)", hint: "All events" },
    { id: "activated", label: "Connections Activated", value: summary.activations || 0, dot: "var(--ads-lime)", hint: "Click to filter" },
    { id: "deactivated", label: "Connections Deactivated", value: summary.deactivations || 0, dot: "var(--ads-coral)", hint: "Click to filter" },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const active = viewType === kpi.id;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setViewType(kpi.id)}
              className="p-5 rounded-xl text-left transition-all"
              style={{
                backgroundColor: "var(--ds-surface-raised)",
                border: active ? "1px solid var(--ds-background-brand-bold)" : "1px solid var(--ds-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: kpi.dot }} />
                  <span className="text-xs font-semibold" style={{ color: "var(--ds-text-subtle)" }}>
                    {kpi.label}
                  </span>
                </div>
                <span className="text-[11px]" style={{ color: "var(--ds-text-subtlest)" }}>
                  {kpi.hint}
                </span>
              </div>
              <div className="text-2xl font-bold ads-tabular mt-2.5" style={{ color: "var(--ds-text)" }}>
                {kpi.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Activity Table Panel */}
      <div className="ads-panel">
        <div className="ads-panel-header flex-wrap">
          <div>
            <h3 className="ads-panel-title">Connection Activity Log</h3>
            <p className="ads-panel-subtitle">
              Showing {dataToShow.length} events
              {filters.fromDate && filters.toDate
                ? ` from ${formatDate(filters.fromDate)} to ${formatDate(filters.toDate)}`
                : ""}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onToggleColumn && (
              <ColumnVisibilityDropdown
                columns={CONNECTION_REPORT_COLUMNS}
                hiddenKeys={hiddenColumns}
                onToggle={onToggleColumn}
                onShowAll={onShowAllColumns}
              />
            )}
            {[
              { id: "all", label: `All (${connectionData.length})` },
              { id: "activated", label: `Activated (${activatedConnections.length})` },
              { id: "deactivated", label: `Deactivated (${deactivatedConnections.length})` },
            ].map((tab) => {
              const active = viewType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewType(tab.id)}
                  className="ads-pill-btn ads-tabular"
                  style={{
                    padding: "5px 12px",
                    fontSize: "12px",
                    backgroundColor: active ? "var(--ds-background-brand-bold)" : "transparent",
                    color: active ? "var(--ds-text-inverse)" : "var(--ds-text-subtle)",
                    borderColor: active ? "var(--ds-background-brand-bold)" : "var(--ds-border)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 rounded" style={{ backgroundColor: "var(--ds-background-neutral)" }} />
              ))}
            </div>
          ) : dataToShow.length === 0 ? (
            <div className="py-12 text-center" style={{ color: "var(--ds-text-subtlest)" }}>
              <p className="text-sm font-medium" style={{ color: "var(--ds-text-subtle)" }}>
                No connection activity found for the selected criteria
              </p>
              <p className="text-xs mt-1">Try adjusting your filters or date range</p>
            </div>
          ) : (
            <table className="ads-table">
              <thead>
                <tr>
                  {isVisible("status") && <th>Status</th>}
                  {isVisible("subscriber") && <th>Subscriber</th>}
                  {isVisible("code") && <th>Code</th>}
                  {isVisible("location") && <th>Area &amp; Street</th>}
                  {isVisible("reason") && <th>Reason</th>}
                  {isVisible("date") && <th className="text-right">Date &amp; Time</th>}
                </tr>
              </thead>
              <tbody>
                {dataToShow.map((activity, index) => {
                  const isAct = activity.activity_type === "activate";
                  return (
                    <tr key={activity.activity_id || index}>
                      {isVisible("status") && (
                        <td>
                          <span className={`ads-lozenge ${isAct ? "ads-lozenge-success" : "ads-lozenge-danger"}`}>
                            {isAct ? "Activated" : "Deactivated"}
                          </span>
                        </td>
                      )}
                      {isVisible("subscriber") && (
                        <td className="font-medium subscriber-name">
                          {activity.subscriber_name || "Unknown Subscriber"}
                        </td>
                      )}
                      {isVisible("code") && (
                        <td>
                          <span className="ads-lozenge ads-lozenge-neutral ads-tabular">
                            {activity.street_id}-{activity.connection_id}
                          </span>
                        </td>
                      )}
                      {isVisible("location") && (
                        <td>
                          <div className="text-sm">{activity.area || "N/A"}</div>
                          {activity.street && (
                            <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                              {activity.street}
                            </div>
                          )}
                        </td>
                      )}
                      {isVisible("reason") && (
                        <td style={{ color: "var(--ds-text-subtle)" }}>
                          {activity.reason || "No reason specified"}
                        </td>
                      )}
                      {isVisible("date") && (
                        <td className="text-right ads-tabular">
                          <div>{new Date(activity.activity_date).toLocaleDateString()}</div>
                          <div className="text-xs" style={{ color: "var(--ds-text-subtlest)" }}>
                            {new Date(activity.activity_date).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConnectionReports;
