import React from 'react';

const EmptyState = ({ 
  icon = '📄', 
  title = 'No data found', 
  description = 'Get started by adding some data',
  action = null,
  className = '' 
}) => {
  return (
    <div className={`flex flex-col items-center justify-center py-12 px-6 text-center ${className}`}>
      {/* Illustration Background */}
      <div className="relative mb-6">
        {/* Background blur circles */}
        <div className="absolute -top-4 -left-4 w-16 h-16 bg-gradient-to-br from-blue-400/20 to-purple-600/20 rounded-full blur-xl"></div>
        <div className="absolute -bottom-2 -right-2 w-12 h-12 bg-gradient-to-br from-green-400/20 to-blue-600/20 rounded-full blur-lg"></div>
        
        {/* Main illustration container */}
        <div className="relative z-10 w-24 h-24 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-600">
          <span className="text-4xl opacity-60">{icon}</span>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-sm">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          {title}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          {description}
        </p>
        
        {/* Action button if provided */}
        {action && (
          <div className="mt-4">
            {action}
          </div>
        )}
      </div>

      {/* Decorative elements */}
      <div className="flex space-x-2 mt-8 opacity-30">
        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
        <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse delay-75"></div>
        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse delay-150"></div>
      </div>
    </div>
  );
};

// Specific empty state components for different contexts
export const NoSubscribersFound = ({ onAdd }) => (
  <EmptyState
    icon="👥"
    title="No subscribers found"
    description="Start by adding your first subscriber to manage their cable TV services"
    action={
      onAdd && (
        <button
          onClick={onAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200"
        >
          Add Subscriber
        </button>
      )
    }
  />
);

export const NoBillsFound = () => (
  <EmptyState
    icon="📋"
    title="No bills generated"
    description="Bills will appear here once they're generated for subscribers"
  />
);

export const NoPaymentsFound = () => (
  <EmptyState
    icon="💰"
    title="No payments recorded"
    description="Payment history will be displayed here once transactions are processed"
  />
);

export const SearchNotFound = ({ searchTerm, onClear }) => (
  <EmptyState
    icon="🔍"
    title={`No results for "${searchTerm}"`}
    description="Try adjusting your search terms or clear the search to see all items"
    action={
      onClear && (
        <button
          onClick={onClear}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors duration-200"
        >
          Clear Search
        </button>
      )
    }
  />
);

export const LoadingState = ({ message = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
    <div className="relative mb-6">
      {/* Animated loading circles */}
      <div className="w-16 h-16 relative">
        <div className="absolute inset-0 rounded-full border-4 border-gray-200 dark:border-gray-700"></div>
        <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
      </div>
    </div>
    
    <div className="max-w-sm">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
        {message}
      </h3>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Please wait while we fetch your data...
      </p>
    </div>
  </div>
);

export const ErrorState = ({ message = 'Something went wrong', onRetry }) => (
  <EmptyState
    icon="⚠️"
    title="Error occurred"
    description={message}
    action={
      onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors duration-200"
        >
          Try Again
        </button>
      )
    }
  />
);

export default EmptyState;