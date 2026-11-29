import React, { useState, useEffect, useRef } from "react";

const SearchBar = ({
  onSearch,
  onClear,
  searchTerm = "",
  loading = false,
  placeholder = "Search items...",
  showFilters = true,
}) => {
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  const [searchFilters, setSearchFilters] = useState({
    category: "",
    priceMin: "",
    priceMax: "",
    sortBy: "created_at",
    sortOrder: "desc",
  });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const searchInputRef = useRef(null);
  const debounceRef = useRef(null);

  // Categories for filter dropdown
  const categories = [
    "Electronics",
    "Books",
    "Clothing",
    "Home & Garden",
    "Sports",
    "Automotive",
    "Health & Beauty",
    "Toys & Games",
    "Music",
    "Movies",
    "Kitchen",
    "Office",
    "Other",
  ];

  const sortOptions = [
    { value: "title", label: "Title" },
    { value: "category", label: "Category" },
    { value: "price", label: "Price" },
    { value: "created_at", label: "Date Created" },
    { value: "updated_at", label: "Date Updated" },
  ];

  // Update local search term when prop changes
  useEffect(() => {
    setLocalSearchTerm(searchTerm);
  }, [searchTerm]);

  // Debounced search function
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      if (onSearch && localSearchTerm !== searchTerm) {
        onSearch(localSearchTerm, searchFilters);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [localSearchTerm, onSearch, searchTerm, searchFilters]);

  // Handle search input change
  const handleSearchChange = (e) => {
    console.log(e.target.value);
    if (e.target.value !== "") {
      setLocalSearchTerm(e.target.value);
    }
  };

  // Handle immediate search (on Enter or search button click)
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    if (onSearch) {
      onSearch(localSearchTerm, searchFilters);
    }
  };

  // Handle clear search
  const handleClear = () => {
    setLocalSearchTerm("");
    setSearchFilters({
      category: "",
      priceMin: "",
      priceMax: "",
      sortBy: "created_at",
      sortOrder: "desc",
    });
    if (onClear) {
      onClear();
    }
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  // Handle filter changes
  const handleFilterChange = (filterName, value) => {
    setSearchFilters((prev) => ({
      ...prev,
      [filterName]: value,
    }));
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      handleClear();
    }
  };

  // Focus search input (for external use)
  const focusSearch = () => {
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  // Check if any filters are active
  const hasActiveFilters =
    searchFilters.category ||
    searchFilters.priceMin ||
    searchFilters.priceMax ||
    searchFilters.sortBy !== "created_at" ||
    searchFilters.sortOrder !== "desc";

  return (
    <div className="ds-card" style={{ marginBottom: 'var(--ds-space-300)' }}>
      {/* Main Search Bar - Atlassian Style */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center"
        style={{ gap: 'var(--ds-space-150)' }}
      >
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 flex items-center pointer-events-none" style={{ paddingLeft: 'var(--ds-space-150)' }}>
            <svg
              className="ds-text-subtlest"
              style={{ width: '20px', height: '20px' }}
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
          <input
            ref={searchInputRef}
            type="text"
            value={localSearchTerm}
            onChange={handleSearchChange}
            onKeyDown={handleKeyDown}
            className="ds-input"
            style={{ 
              paddingLeft: 'calc(var(--ds-space-400) + 4px)',
              paddingRight: localSearchTerm ? 'calc(var(--ds-space-400) + 4px)' : 'var(--ds-space-150)'
            }}
            placeholder={placeholder}
            disabled={loading}
          />
          {localSearchTerm && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute inset-y-0 right-0 flex items-center ds-text-subtlest hover:ds-text-subtle"
              style={{ paddingRight: 'var(--ds-space-150)' }}
            >
              <svg
                style={{ width: '20px', height: '20px' }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="ds-button ds-button-primary"
          style={{ minWidth: '80px' }}
        >
          {loading ? (
            <svg
              className="animate-spin"
              style={{ width: '20px', height: '20px' }}
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
          ) : (
            "Search"
          )}
        </button>

        {showFilters && (
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`ds-button ${
              showAdvancedFilters || hasActiveFilters
                ? "ds-button-primary"
                : "ds-button-secondary"
            }`}
            style={{ 
              backgroundColor: (showAdvancedFilters || hasActiveFilters) ? 'var(--ds-background-accent-blue-subtle)' : undefined,
              color: (showAdvancedFilters || hasActiveFilters) ? 'var(--ds-text-accent-blue)' : undefined
            }}
          >
            <svg
              style={{ width: '20px', height: '20px' }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.414A1 1 0 013 6.707V4z"
              />
            </svg>
          </button>
        )}
      </form>

      {/* Advanced Filters - Atlassian Style */}
      {showFilters && showAdvancedFilters && (
        <div style={{ marginTop: 'var(--ds-space-200)', paddingTop: 'var(--ds-space-200)', borderTop: '1px solid var(--ds-border)' }}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4" style={{ gap: 'var(--ds-space-200)' }}>
            {/* Category Filter */}
            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Category
              </label>
              <select
                value={searchFilters.category}
                onChange={(e) => handleFilterChange("category", e.target.value)}
                className="ds-input"
                style={{ appearance: 'none', backgroundImage: "url('data:image/svg+xml;charset=US-ASCII,<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 4 5\"><path fill=\"%23666\" d=\"M2 0L0 2h4zm0 5L0 3h4z\"/></svg>')", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', backgroundSize: '12px', paddingRight: 'var(--ds-space-400)' }}
              >
                <option value="">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Range */}
            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Min Price
              </label>
              <input
                type="number"
                value={searchFilters.priceMin}
                onChange={(e) => handleFilterChange("priceMin", e.target.value)}
                placeholder="$0"
                min="0"
                step="0.01"
                className="ds-input"
              />
            </div>

            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Max Price
              </label>
              <input
                type="number"
                value={searchFilters.priceMax}
                onChange={(e) => handleFilterChange("priceMax", e.target.value)}
                placeholder="$999"
                min="0"
                step="0.01"
                className="ds-input"
              />
            </div>

            {/* Sort Options */}
            <div>
              <label className="ds-body-small ds-text-subtle" style={{ display: 'block', marginBottom: 'var(--ds-space-050)', fontWeight: 'var(--ds-font-weight-medium)' }}>
                Sort By
              </label>
              <div className="flex" style={{ gap: 'var(--ds-space-100)' }}>
                <select
                  value={searchFilters.sortBy}
                  onChange={(e) => handleFilterChange("sortBy", e.target.value)}
                  className="ds-input flex-1"
                  style={{ appearance: 'none', backgroundImage: "url('data:image/svg+xml;charset=US-ASCII,<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 4 5\"><path fill=\"%23666\" d=\"M2 0L0 2h4zm0 5L0 3h4z\"/></svg>')", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', backgroundSize: '12px', paddingRight: 'var(--ds-space-400)' }}
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    handleFilterChange(
                      "sortOrder",
                      searchFilters.sortOrder === "asc" ? "desc" : "asc"
                    )
                  }
                  className="ds-button ds-button-secondary"
                  style={{ minWidth: '40px' }}
                  title={`Sort ${
                    searchFilters.sortOrder === "asc"
                      ? "Descending"
                      : "Ascending"
                  }`}
                >
                  {searchFilters.sortOrder === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>
          </div>

          {/* Filter Actions */}
          {hasActiveFilters && (
            <div style={{ marginTop: 'var(--ds-space-200)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={handleClear}
                className="ds-button ds-button-subtle ds-body-small"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Search Status - Atlassian Style */}
      {localSearchTerm && (
        <div className="ds-body-small ds-text-subtle" style={{ marginTop: 'var(--ds-space-100)' }}>
          {loading ? "Searching..." : `Searching for "${localSearchTerm}"`}
          {hasActiveFilters && " with filters applied"}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
