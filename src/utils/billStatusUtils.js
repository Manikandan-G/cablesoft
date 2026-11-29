// Utility functions for calculating bill status indicators
import { parseLocalDate } from "./dateUtils";

/**
 * Calculate the bill status for a subscriber based on their unpaid bills
 * @param {Array} bills - Array of unpaid bills for the subscriber
 * @returns {Object} - Status object with type and label
 */
export const calculateBillStatus = (bills, billingType = 'postpaid') => {
  if (!bills || bills.length === 0) {
    return {
      type: 'normal',
      label: 'Current',
      color: 'green',
      bgColor: 'bg-green-100',
      textColor: 'text-green-800',
      description: 'No pending bills'
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isPrepaid = billingType === 'prepaid';
  
  let worstStatus = {
    type: 'normal',
    label: 'Current',
    color: 'green',
    bgColor: 'bg-green-100',
    textColor: 'text-green-800',
    description: 'Bills up to date'
  };

  // Check all unpaid bills to find the worst status
  for (const bill of bills) {
    if (bill.status === 'paid') continue; // Skip paid bills
    
    const dueDate = parseLocalDate(bill.due_date);
    if (!dueDate) continue;
    
    const daysDifference = Math.round((dueDate - today) / (1000 * 60 * 60 * 24));
    
    let currentStatus;
    
    // Prepaid has 0-day grace: unpaid on or past due date -> immediate Disconnect
    if (daysDifference < 0 || (isPrepaid && daysDifference <= 0)) {
      currentStatus = {
        type: 'disconnect',
        label: 'Disconnect',
        color: 'red',
        bgColor: 'bg-red-100',
        textColor: 'text-red-800',
        description:
          daysDifference === 0
            ? 'Prepaid bill unpaid (due immediately)'
            : `Bill overdue by ${Math.abs(daysDifference)} day(s)`
      };
    } else if (daysDifference <= 2) {
      // Bill is due within 2 days (including today)
      currentStatus = {
        type: 'expiring',
        label: 'Expiring',
        color: 'yellow',
        bgColor: 'bg-yellow-100',
        textColor: 'text-yellow-800',
        description: daysDifference === 0 ? 'Due today' : `Due in ${daysDifference} day(s)`
      };
    } else {
      // Bill is not due yet (more than 2 days away)
      currentStatus = {
        type: 'normal',
        label: 'Current',
        color: 'green',
        bgColor: 'bg-green-100',
        textColor: 'text-green-800',
        description: `Due in ${daysDifference} day(s)`
      };
    }
    
    // Update worst status based on priority: disconnect > expiring > normal
    if (currentStatus.type === 'disconnect' || 
        (currentStatus.type === 'expiring' && worstStatus.type !== 'disconnect')) {
      worstStatus = currentStatus;
    }
  }
  
  return worstStatus;
};

/**
 * Get unpaid bills for a subscriber
 * @param {number} accountId - Subscriber account ID
 * @returns {Promise<Array>} - Array of unpaid bills
 */
export const getUnpaidBills = async (accountId) => {
  try {
    const { DatabaseService } = await import('../services/databaseService');
    const bills = await DatabaseService.getBills(accountId);
    
    // Filter for unpaid bills (status !== 'paid' and amount_due > 0)
    return bills.filter(bill => 
      bill.status !== 'paid' && 
      (bill.amount_due > 0 || (bill.total_due - bill.paid_amount) > 0)
    );
  } catch (error) {
    console.error('Error fetching unpaid bills:', error);
    return [];
  }
};

/**
 * Get bill status for a subscriber (combines fetching and calculation)
 * @param {number} accountId - Subscriber account ID
 * @returns {Promise<Object>} - Status object
 */
export const getSubscriberBillStatus = async (accountId) => {
  const unpaidBills = await getUnpaidBills(accountId);
  return calculateBillStatus(unpaidBills);
};

/**
 * Bulk get bill status for multiple subscribers
 * @param {Array} subscribers - Array of subscriber objects with account_id
 * @returns {Promise<Map>} - Map of account_id to status object
 */
export const getBulkSubscriberBillStatus = async (subscribers) => {
  const statusMap = new Map();
  
  try {
    const { DatabaseService } = await import('../services/databaseService');
    
    // Get all bills for all subscribers in one query
    const allBills = await DatabaseService.getAllBills();
    
    // Group bills by account_id
    const billsByAccount = new Map();
    allBills.forEach(bill => {
      if (!billsByAccount.has(bill.account_id)) {
        billsByAccount.set(bill.account_id, []);
      }
      billsByAccount.get(bill.account_id).push(bill);
    });
    
    // Calculate status for each subscriber
    subscribers.forEach(subscriber => {
      const accountId = subscriber.account_id;
      const subscriberBills = billsByAccount.get(accountId) || [];
      
      // Filter for unpaid bills
      const unpaidBills = subscriberBills.filter(bill => 
        bill.status !== 'paid' && 
        (bill.amount_due > 0 || (bill.total_due - bill.paid_amount) > 0)
      );
      
      const status = calculateBillStatus(unpaidBills, subscriber.billing_type || 'postpaid');
      statusMap.set(accountId, status);
    });
    
    return statusMap;
  } catch (error) {
    console.error('Error fetching bulk bill status:', error);
    
    // Return default status for all subscribers if error occurs
    subscribers.forEach(subscriber => {
      statusMap.set(subscriber.account_id, {
        type: 'normal',
        label: 'Current',
        color: 'green',
        bgColor: 'bg-green-100',
        textColor: 'text-green-800',
        description: 'Status unavailable'
      });
    });
    
    return statusMap;
  }
};