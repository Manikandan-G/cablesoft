import React, { useState } from "react";
import BillingForm from "../components/Forms/BillingForm";
import PaymentForm from "../components/Forms/PaymentForm";
import BillingHistoryTable from "../components/Tables/BillingHistoryTable";
import PaymentHistoryTable from "../components/Tables/PaymentHistoryTable";
import SearchBar from "../components/SearchBar";

const BillingPage = () => {
  const [activeTab, setActiveTab] = useState('billing');
  const [subscriberCode, setSubscriberCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState(null);

  const handleSearch = (term) => {
    setSearchTerm(term);
    if (term && term.includes('-')) {
      setSubscriberCode(term);
    } else {
      setSubscriberCode('');
    }
  };

  const handleClear = () => {
    setSearchTerm('');
    setSubscriberCode('');
    setMessage(null);
  };

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 5000);
  };

  const showError = (text) => {
    showMessage(text, 'error');
  };

  const tabs = [
    {
      id: 'billing',
      name: 'Generate Bills',
      icon: '📋',
      description: 'Generate new bills for subscribers'
    },
    {
      id: 'payment',
      name: 'Process Payments',
      icon: '💳',
      description: 'Record and process subscriber payments'
    },
    {
      id: 'bill-history',
      name: 'Billing History',
      icon: '📊',
      description: 'View billing history and records'
    },
    {
      id: 'payment-history',
      name: 'Payment History',
      icon: '💰',
      description: 'View payment history and transactions'
    }
  ];

  const getTabColor = (tabId) => {
    switch (tabId) {
      case 'billing':
        return 'text-blue-600 border-blue-600 bg-blue-50';
      case 'payment':
        return 'text-green-600 border-green-600 bg-green-50';
      case 'bill-history':
        return 'text-purple-600 border-purple-600 bg-purple-50';
      case 'payment-history':
        return 'text-orange-600 border-orange-600 bg-orange-50';
      default:
        return 'text-gray-600 border-gray-600 bg-gray-50';
    }
  };

  const getInactiveTabColor = (tabId) => {
    switch (tabId) {
      case 'billing':
        return 'text-blue-600 hover:text-blue-700 hover:border-blue-300';
      case 'payment':
        return 'text-green-600 hover:text-green-700 hover:border-green-300';
      case 'bill-history':
        return 'text-purple-600 hover:text-purple-700 hover:border-purple-300';
      case 'payment-history':
        return 'text-orange-600 hover:text-orange-700 hover:border-orange-300';
      default:
        return 'text-gray-600 hover:text-gray-700 hover:border-gray-300';
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'billing':
        return (
          <BillingForm
            subscriberCode={subscriberCode}
            onSuccess={(msg) => showMessage(msg, 'success')}
            onError={showError}
          />
        );
      case 'payment':
        return (
          <PaymentForm
            subscriberCode={subscriberCode}
            onSuccess={(msg) => showMessage(msg, 'success')}
            onError={showError}
          />
        );
      case 'bill-history':
        return (
          <BillingHistoryTable
            subscriberCode={subscriberCode}
            onError={showError}
          />
        );
      case 'payment-history':
        return (
          <PaymentHistoryTable
            subscriberCode={subscriberCode}
            onError={showError}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Page Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-6 flex-shrink-0">
        <div className="flex justify-between items-center">
          <div>
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Billing & Payments</h1>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Manage subscriber billing, process payments, and view transaction history
                </p>
              </div>
            </div>
          </div>
          
          {/* Search Bar */}
          <div className="w-80">
            <SearchBar
              onSearch={handleSearch}
              onClear={handleClear}
              searchTerm={searchTerm}
              placeholder="Search by subscriber code (e.g., 1-1)..."
              loading={false}
            />
          </div>
        </div>
      </div>

      {/* Message Display */}
      {message && (
        <div className={`px-6 py-3 border-b ${message.type === 'error' 
          ? 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800' 
          : 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800'
        }`}>
          <div className="flex items-center">
            <span className="mr-2">
              {message.type === 'error' ? '⚠️' : '✅'}
            </span>
            {message.text}
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 flex-shrink-0">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap transition-all duration-200
                ${activeTab === tab.id
                  ? `border-current ${getTabColor(tab.id)}`
                  : `border-transparent ${getInactiveTabColor(tab.id)} hover:border-current`
                }
              `}
            >
              <div className="flex items-center space-x-2">
                <span className="text-lg">{tab.icon}</span>
                <div className="text-left">
                  <div className="font-medium">{tab.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 font-normal">{tab.description}</div>
                </div>
              </div>
            </button>
          ))}
        </nav>
      </div>

      {/* Content Area */}
      <div className="flex-1 p-6 overflow-auto bg-gray-50 dark:bg-gray-900">
        <div className="max-w-6xl mx-auto">
          {/* Content background decoration */}
          <div className="relative">
            <div className="absolute top-0 left-1/4 w-64 h-64 bg-gradient-to-br from-blue-400/10 to-purple-600/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 right-1/4 w-48 h-48 bg-gradient-to-br from-green-400/10 to-blue-600/10 rounded-full blur-3xl"></div>
            <div className="relative z-10">
              {renderContent()}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 px-6 py-3 flex-shrink-0">
        <div className="flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></span>
              <span>Active Subscriber: {subscriberCode || 'None selected'}</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
              <span>Current Tab: {tabs.find(tab => tab.id === activeTab)?.name}</span>
            </div>
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-500 flex items-center">
            <span className="mr-1">💡</span>
            <span>Tip: Use the search bar to quickly find subscribers by their code (format: street-connection)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingPage;