import React from "react";
import DataTable from "../DataTable";
import SearchBar from "../SearchBar";

const SplitPageLayout = ({
  title,
  formComponent,
  tableData,
  tableColumns,
  onEdit,
  onDelete,
  onRefresh,
  loading,
  error,
  searchTerm,
  onSearch,
  onClear,
  exportFileName,
  idField = "id",
  scrollToItem = null, // Item to scroll to (e.g., newly added or found item)
  showActions = false, // Configuration to show/hide actions column
  customData = null, // Additional data for custom column rendering
}) => (
  <div className="h-full flex flex-col ds-surface">
    {/* Page Header - Atlassian Style */}
    <div className="ds-surface-raised ds-border flex-shrink-0" style={{ padding: 'var(--ds-space-300) var(--ds-space-400)', borderBottom: '1px solid var(--ds-border)' }}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="ds-heading-medium" style={{ marginBottom: 'var(--ds-space-050)' }}>
            {title}
          </h2>
          <p className="ds-text-subtle ds-body-small">
            Manage your {title.toLowerCase()} data efficiently
          </p>
        </div>
        
        {/* Atlassian-style breadcrumb indicator */}
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--ds-text-accent-blue)' }}></div>
          <span className="ds-body-small ds-text-subtle">Active</span>
        </div>
      </div>
    </div>

    {/* Main Content Area */}
    <div className="flex-1 flex overflow-hidden">
      {/* Left Half - Form - Atlassian Style */}
      <div className="w-1/2 ds-surface-sunken overflow-y-auto" style={{ borderRight: '1px solid var(--ds-border)' }}>
        <div style={{ padding: 'var(--ds-space-300)' }}>
          {/* Form container with Atlassian card styling */}
          <div className="ds-card">
            {formComponent}
          </div>
        </div>
      </div>

      {/* Right Half - Table - Atlassian Style */}
      <div className="w-1/2 ds-surface flex flex-col">
        {/* Search Bar - Fixed - Atlassian Style */}
        <div className="flex-shrink-0 ds-surface-raised" style={{ 
          padding: 'var(--ds-space-200)', 
          borderBottom: '1px solid var(--ds-border)' 
        }}>
          <SearchBar
            onSearch={onSearch}
            onClear={onClear}
            searchTerm={searchTerm}
            loading={loading}
            placeholder={`Search ${title.toLowerCase()}...`}
          />
        </div>

        {/* Table Container - Atlassian Style */}
        <div className="flex-1 overflow-hidden ds-surface">
          <div className="h-full">
            <style jsx>{`
              .atlassian-table-container {
                height: 100%;
                overflow: auto;
                background-color: var(--ds-surface);
              }
              .atlassian-table-container table {
                width: 100%;
              }
              .atlassian-table-container thead th {
                position: sticky;
                top: 0;
                z-index: 10;
                background-color: var(--ds-surface-raised);
                border-bottom: 1px solid var(--ds-border);
                color: var(--ds-text-subtle);
                font-size: var(--ds-font-size-075);
                font-weight: var(--ds-font-weight-semibold);
                text-transform: uppercase;
                letter-spacing: 0.5px;
                padding: var(--ds-space-150) var(--ds-space-200);
              }
              
              /* Atlassian-style scrollbar */
              .atlassian-table-container::-webkit-scrollbar {
                width: 8px;
                height: 8px;
              }
              .atlassian-table-container::-webkit-scrollbar-track {
                background: var(--ds-surface-raised);
                border-radius: var(--ds-border-radius);
              }
              .atlassian-table-container::-webkit-scrollbar-thumb {
                background: var(--ds-border-bold);
                border-radius: var(--ds-border-radius);
              }
              .atlassian-table-container::-webkit-scrollbar-thumb:hover {
                background: var(--ds-text-subtlest);
              }
              
              /* Table rows */
              .atlassian-table-container tbody tr {
                border-bottom: 1px solid var(--ds-border);
                transition: background-color 0.2s ease;
              }
              .atlassian-table-container tbody tr:hover {
                background-color: var(--ds-surface-raised);
              }
              .atlassian-table-container tbody td {
                padding: var(--ds-space-150) var(--ds-space-200);
                color: var(--ds-text);
                font-size: var(--ds-font-size-100);
              }
            `}</style>
            <div className="atlassian-table-container">
              <DataTable
                data={tableData}
                columns={tableColumns}
                title={title}
                loading={loading}
                error={error}
                onEdit={onEdit}
                onDelete={onDelete}
                onRefresh={onRefresh}
                exportFileName={exportFileName}
                idField={idField}
                enableSelection={true}
                enableExport={true}
                scrollToItem={scrollToItem}
                showActions={showActions}
                enablePrint={true}
                customData={customData}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default SplitPageLayout;
