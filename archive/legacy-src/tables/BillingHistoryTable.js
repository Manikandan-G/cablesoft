import React, { useState, useEffect } from "react";
import { DatabaseService } from "../../services/ipcService";

const BillingHistoryTable = ({ subscriberCode, onError }) => {
  const [subscriber, setSubscriber] = useState(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sortField, setSortField] = useState('bill_date');
  const [sortDirection, setSortDirection] = useState('desc');

  useEffect(() => {
    if (subscriberCode) {
      loadBillingHistory();
    } else {
      setSubscriber(null);
      setBills([]);
    }
  }, [subscriberCode]);

  const loadBillingHistory = async () => {
    setLoading(true);
    try {
      const subscriberData = await DatabaseService.getSubscriberByCode(subscriberCode);
      if (subscriberData) {
        setSubscriber(subscriberData);
        const billsData = await DatabaseService.getBills(subscriberData.account_id);
        setBills(billsData);
      } else {
        setSubscriber(null);
        setBills([]);
      }
    } catch (error) {
      console.error("Error loading billing history:", error);
      onError && onError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedBills = [...bills].sort((a, b) => {
    let aValue = a[sortField];
    let bValue = b[sortField];

    // Handle date sorting
    if (sortField.includes('date')) {
      aValue = new Date(aValue);
      bValue = new Date(bValue);
    }

    // Handle numeric sorting
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
    }

    // Handle string sorting
    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return sortDirection === 'asc' 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }

    // Handle date sorting
    if (aValue instanceof Date && bValue instanceof Date) {
      return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
    }

    return 0;
  });

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getBillStatusColor = (status) => {
    switch (status) {
      case 'paid':
        return 'text-green-600 bg-green-100';
      case 'pending':
        return 'text-yellow-600 bg-yellow-100';
      case 'overdue':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const SortIcon = ({ field }) => {
    if (sortField !== field) {
      return <span className="text-gray-400">↕</span>;
    }
    return (
      <span className="text-blue-600">
        {sortDirection === 'asc' ? '↑' : '↓'}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-4 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!subscriber) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-center text-gray-500">
          <div className="text-4xl mb-4">📋</div>
          <p>Enter a subscriber code to view billing history</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="px-6 py-4 bg-blue-50 border-b border-blue-200">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-blue-900">Billing History</h3>
          <div className="text-sm text-blue-700">
            <span className="font-medium">{subscriber.subscriber_name}</span> - {subscriber.code}
          </div>
        </div>
      </div>

      <div className="p-6">
        {bills.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <div className="text-3xl mb-4">📄</div>
            <p className="font-medium">No billing history found</p>
            <p className="text-sm mt-1">No bills have been generated for this subscriber yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th 
                    className="text-left py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('bill_id')}
                  >
                    <div className="flex items-center space-x-1">
                      <span>Bill ID</span>
                      <SortIcon field="bill_id" />
                    </div>
                  </th>
                  <th 
                    className="text-left py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('bill_date')}
                  >
                    <div className="flex items-center space-x-1">
                      <span>Bill Date</span>
                      <SortIcon field="bill_date" />
                    </div>
                  </th>
                  <th 
                    className="text-left py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('due_date')}
                  >
                    <div className="flex items-center space-x-1">
                      <span>Due Date</span>
                      <SortIcon field="due_date" />
                    </div>
                  </th>
                  <th 
                    className="text-right py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('subscription_amount')}
                  >
                    <div className="flex items-center justify-end space-x-1">
                      <span>Subscription</span>
                      <SortIcon field="subscription_amount" />
                    </div>
                  </th>
                  <th 
                    className="text-right py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('previous_balance')}
                  >
                    <div className="flex items-center justify-end space-x-1">
                      <span>Previous Balance</span>
                      <SortIcon field="previous_balance" />
                    </div>
                  </th>
                  <th 
                    className="text-right py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('credit_applied')}
                  >
                    <div className="flex items-center justify-end space-x-1">
                      <span>Credit Applied</span>
                      <SortIcon field="credit_applied" />
                    </div>
                  </th>
                  <th 
                    className="text-right py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('amount_due')}
                  >
                    <div className="flex items-center justify-end space-x-1">
                      <span>Amount Due</span>
                      <SortIcon field="amount_due" />
                    </div>
                  </th>
                  <th 
                    className="text-center py-3 px-2 font-medium text-gray-700 cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('status')}
                  >
                    <div className="flex items-center justify-center space-x-1">
                      <span>Status</span>
                      <SortIcon field="status" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedBills.map((bill, index) => (
                  <tr key={bill.bill_id} className={`border-b border-gray-100 hover:bg-gray-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                    <td className="py-3 px-2">
                      <span className="font-medium text-gray-900">#{bill.bill_id}</span>
                    </td>
                    <td className="py-3 px-2 text-gray-700">
                      {formatDate(bill.bill_date)}
                    </td>
                    <td className="py-3 px-2 text-gray-700">
                      {formatDate(bill.due_date)}
                    </td>
                    <td className="py-3 px-2 text-right text-gray-900 font-medium">
                      {formatCurrency(bill.subscription_amount)}
                    </td>
                    <td className="py-3 px-2 text-right">
                      <span className={`font-medium ${bill.previous_balance < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                        {formatCurrency(bill.previous_balance)}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <span className="font-medium text-green-600">
                        {formatCurrency(bill.credit_applied)}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <span className="font-semibold text-blue-600">
                        {formatCurrency(bill.amount_due)}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getBillStatusColor(bill.status)}`}>
                        {bill.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Summary Row */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex justify-between text-sm font-medium text-gray-700">
                <span>Total Bills: {bills.length}</span>
                <div className="space-x-4">
                  <span>Total Amount Due: 
                    <span className="text-blue-600 font-semibold ml-1">
                      {formatCurrency(bills.reduce((sum, bill) => sum + bill.amount_due, 0))}
                    </span>
                  </span>
                  <span>Unpaid Bills: 
                    <span className="text-red-600 font-semibold ml-1">
                      {bills.filter(bill => bill.status !== 'paid').length}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default BillingHistoryTable;