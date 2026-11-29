const { ipcMain } = require("electron");
const DatabaseManager = require("../database/db");

// Lazily initialized when registerDatabaseHandlers() is called inside app.whenReady()
let dbManager = null;

function formatSubscriber(item) {
  if (!item) return null;
  return {
    ...item,
    name: item.subscriber_name,
    code: `${item.street_id}-${item.connection_id}`,
    billing_type: item.billing_type || "postpaid",
  };
}

// Register all database IPC handlers
async function registerDatabaseHandlers() {
  if (!dbManager) {
    dbManager = new DatabaseManager();
  }
  await dbManager.ready;

  // Get all items
  ipcMain.handle("db-get-all-items", async () => {
    try {
      const items = await dbManager.getAllItems();
      return { success: true, data: items };
    } catch (error) {
      console.error("Error getting all items:", error);
      return { success: false, error: error.message };
    }
  });

  // Get single item
  ipcMain.handle("db-get-item", async (event, id) => {
    try {
      const item = await dbManager.getItem(id);

      if (!item) {
        return { success: false, error: "Item not found" };
      }

      return { success: true, data: item };
    } catch (error) {
      console.error("Error getting item:", error);
      return { success: false, error: error.message };
    }
  });

  // Create new item
  ipcMain.handle("db-create-item", async (event, itemData) => {
    try {
      if (!itemData.title) {
        throw new Error("Title is required");
      }

      const result = await dbManager.createItem(itemData);
      const newItem = await dbManager.getItem(result.lastInsertRowid);
      return { success: true, data: newItem };
    } catch (error) {
      console.error("Error creating item:", error);
      return { success: false, error: error.message };
    }
  });

  // Update item
  ipcMain.handle("db-update-item", async (event, id, itemData) => {
    try {
      if (!id) {
        throw new Error("Item ID is required");
      }

      const result = await dbManager.updateItem(id, itemData);

      if (result.changes === 0) {
        throw new Error("Item not found or no changes made");
      }

      const updatedItem = await dbManager.getItem(id);
      return { success: true, data: updatedItem };
    } catch (error) {
      console.error("Error updating item:", error);
      return { success: false, error: error.message };
    }
  });

  // Delete item
  ipcMain.handle("db-delete-item", async (event, id) => {
    try {
      if (!id) {
        throw new Error("Item ID is required");
      }

      const result = await dbManager.deleteItem(id);

      if (result.changes === 0) {
        throw new Error("Item not found");
      }

      return { success: true, data: { id: Number(id), deleted: true } };
    } catch (error) {
      console.error("Error deleting item:", error);
      return { success: false, error: error.message };
    }
  });

  // Search items
  ipcMain.handle("db-search-items", async (event, searchTerm) => {
    try {
      const items = await dbManager.searchItems(searchTerm);

      // Serialize all items
      const serializedItems = items.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        price: item.price,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }));

      return { success: true, data: serializedItems };
    } catch (error) {
      console.error("Error searching items:", error);
      return { success: false, error: error.message };
    }
  });

  // -- SUBSCRIBER IPC HANDLERS --

  // Get all subscribers
  ipcMain.handle(
    "db-get-all-subscribers",
    async (event, account_state = 1, connection_state = null) => {
      try {
        const items = await dbManager.getAllSubscribers(
          account_state,
          connection_state
        );
        return { success: true, data: items.map(formatSubscriber) };
      } catch (error) {
        console.error("Error getting all subscribers:", error);
        return { success: false, error: error.message };
      }
    }
  );

  // Get subscriber by code (street_id and connection_id)
  ipcMain.handle(
    "db-get-subscriber-by-code",
    async (event, streetId, connectionId, accountState = 1) => {
      try {
        const subscriber = await dbManager.getSubscriberByCode(
          streetId,
          connectionId,
          accountState
        );

        if (!subscriber) {
          return { success: false, error: "Subscriber not found" };
        }

        return { success: true, data: formatSubscriber(subscriber) };
      } catch (error) {
        console.error("Error getting subscriber by code:", error);
        return { success: false, error: error.message };
      }
    }
  );

  // Create new subscriber
  ipcMain.handle("db-create-subscriber", async (event, subscriberData) => {
    try {
      if (!subscriberData.subscriber_name) {
        throw new Error("Subscriber name is required");
      }
      if (!subscriberData.street_id || !subscriberData.connection_id) {
        throw new Error("Street ID and Connection ID are required");
      }

      const result = await dbManager.createSubscriber(subscriberData);
      const newSubscriber = await dbManager.getSubscriber(
        result.lastInsertRowid
      );

      return { success: true, data: formatSubscriber(newSubscriber) };
    } catch (error) {
      console.error("Error creating subscriber:", error);
      return { success: false, error: error.message };
    }
  });

  // Update subscriber
  ipcMain.handle(
    "db-update-subscriber",
    async (event, accountId, subscriberData) => {
      try {
        if (!accountId) {
          throw new Error("Account ID is required");
        }

        const result = await dbManager.updateSubscriber(
          accountId,
          subscriberData
        );

        if (result.changes === 0) {
          throw new Error("Subscriber not found or no changes made");
        }

        const updatedSubscriber = await dbManager.getSubscriber(accountId);
        return { success: true, data: formatSubscriber(updatedSubscriber) };
      } catch (error) {
        console.error("Error updating subscriber:", error);
        return { success: false, error: error.message };
      }
    }
  );

  // Update account state (activate/deactivate account)
  ipcMain.handle(
    "db-update-account-state",
    async (event, accountId, accountState) => {
      try {
        if (!accountId) {
          throw new Error("Account ID is required");
        }

        const result = await dbManager.updateAccountState(
          accountId,
          accountState
        );

        if (result.changes === 0) {
          throw new Error("Subscriber not found");
        }

        return {
          success: true,
          data: { account_id: accountId, account_state: accountState },
        };
      } catch (error) {
        console.error("Error updating account state:", error);
        return { success: false, error: error.message };
      }
    }
  );

  // Update connection state (activate/deactivate connection)
  ipcMain.handle(
    "db-update-connection-state",
    async (event, accountId, connectionState) => {
      console.log(`IPC Handler: db-update-connection-state called with accountId: ${accountId}, connectionState: ${connectionState}`);
      
      try {
        if (!accountId) {
          console.error("IPC Handler: Account ID is missing");
          throw new Error("Account ID is required");
        }

        console.log(`IPC Handler: Calling dbManager.updateConnectionStateWithLogging...`);
        const result = await dbManager.updateConnectionStateWithLogging(
          accountId,
          connectionState,
          "Manual connection state change", // reason
          "System User", // performedBy
          null // notes
        );
        console.log(`IPC Handler: Database result:`, result);

        if (result.changes === 0) {
          console.error("IPC Handler: No rows were updated (subscriber not found)");
          throw new Error("Subscriber not found");
        }

        const responseData = {
          success: true,
          data: { account_id: accountId, connection_state: connectionState },
        };
        console.log(`IPC Handler: Returning success:`, responseData);
        return responseData;
      } catch (error) {
        console.error("IPC Handler: Error updating connection state:", error);
        const errorResponse = { success: false, error: error.message };
        console.log(`IPC Handler: Returning error:`, errorResponse);
        return errorResponse;
      }
    }
  );

  // --- BILLING IPC HANDLERS ---

  // Check if bill is due
  ipcMain.handle("db-check-bill-due", async (event, accountId) => {
    try {
      const result = await dbManager.checkBillDue(accountId);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error checking bill due:", error);
      return { success: false, error: error.message };
    }
  });

  // Generate bill for subscriber
  ipcMain.handle("db-generate-bill", async (event, accountId) => {
    try {
      const result = await dbManager.generateBill(accountId);
      return result;
    } catch (error) {
      console.error("Error generating bill:", error);
      return { success: false, error: error.message };
    }
  });

  // Generate bills in bulk (atomic transaction)
  ipcMain.handle("db-generate-bulk-bills", async (event, options) => {
    try {
      const result = await dbManager.generateBulkBills(options);
      return result;
    } catch (error) {
      console.error("Error generating bulk bills:", error);
      return { success: false, error: error.message };
    }
  });

  // Process payment
  ipcMain.handle("db-process-payment", async (event, paymentData) => {
    try {
      const result = await dbManager.processPayment(paymentData);
      return result;
    } catch (error) {
      console.error("Error processing payment:", error);
      return {
        success: false,
        error: error?.message || error?.error || String(error),
      };
    }
  });

  // Get bills for account
  ipcMain.handle("db-get-bills", async (event, accountId) => {
    try {
      const bills = await dbManager.getBills(accountId);
      return { success: true, data: bills };
    } catch (error) {
      console.error("Error getting bills:", error);
      return { success: false, error: error.message };
    }
  });

  // Get all bills
  ipcMain.handle("db-get-all-bills", async () => {
    try {
      const bills = await dbManager.getAllBills();
      return { success: true, data: bills };
    } catch (error) {
      console.error("Error getting all bills:", error);
      return { success: false, error: error.message };
    }
  });

  // Create new bill
  ipcMain.handle("db-create-bill", async (event, billData) => {
    try {
      const result = await dbManager.createBill(billData);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error creating bill:", error);
      return { success: false, error: error.message };
    }
  });

  // Update existing bill
  ipcMain.handle("db-update-bill", async (event, billId, billData) => {
    try {
      const result = await dbManager.updateBill(billId, billData);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error updating bill:", error);
      return { success: false, error: error.message };
    }
  });

  // Delete bill
  ipcMain.handle("db-delete-bill", async (event, billId) => {
    try {
      const result = await dbManager.deleteBill(billId);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error deleting bill:", error);
      return { success: false, error: error.message };
    }
  });

  // Cancel bill (soft delete)
  ipcMain.handle("db-cancel-bill", async (event, billId, reason) => {
    try {
      const result = await dbManager.cancelBill(billId, reason);
      return { success: true, data: result };
    } catch (error) {
      console.error("Error cancelling bill:", error);
      return { success: false, error: error.message };
    }
  });

  // Get bill by ID
  ipcMain.handle("db-get-bill-by-id", async (event, billId, includeCancelled = false) => {
    try {
      const bill = await dbManager.getBillById(billId, includeCancelled);
      return { success: true, data: bill };
    } catch (error) {
      console.error("Error getting bill by ID:", error);
      return { success: false, error: error.message };
    }
  });

  // Get bills by date range for reporting
  ipcMain.handle("db-get-bills-by-date-range", async (event, startDate, endDate, filters = {}) => {
    try {
      const bills = await dbManager.getBillsByDateRange(startDate, endDate, filters);
      return { success: true, data: bills };
    } catch (error) {
      console.error("Error getting bills by date range:", error);
      return { success: false, error: error.message };
    }
  });

  // Get billing summary for date range
  ipcMain.handle("db-get-billing-summary", async (event, startDate, endDate, filters = {}) => {
    try {
      const summary = await dbManager.getBillingSummary(startDate, endDate, filters);
      return { success: true, data: summary };
    } catch (error) {
      console.error("Error getting billing summary:", error);
      return { success: false, error: error.message };
    }
  });

  // Get payments for account
  ipcMain.handle("db-get-payments", async (event, accountId) => {
    console.log(`IPC Handler: db-get-payments called for accountId: ${accountId}`);
    
    try {
      const payments = await dbManager.getPayments(accountId);
      console.log(`IPC Handler: Database returned ${payments?.length || 0} payments`);
      return { success: true, data: payments };
    } catch (error) {
      console.error("IPC Handler: Error getting payments:", error);
      return { success: false, error: error.message };
    }
  });

  // Update payment
  ipcMain.handle("db-update-payment", async (event, paymentId, paymentData) => {
    console.log(`IPC Handler: db-update-payment called for paymentId: ${paymentId}`);
    
    try {
      const result = await dbManager.updatePayment(paymentId, paymentData);
      
      if (result.changes === 0) {
        throw new Error("Payment not found");
      }
      
      return {
        success: true,
        data: { payment_id: paymentId, ...paymentData },
      };
    } catch (error) {
      console.error("IPC Handler: Error updating payment:", error);
      return { success: false, error: error.message };
    }
  });

  // Delete payment
  ipcMain.handle("db-delete-payment", async (event, paymentId) => {
    console.log(`IPC Handler: db-delete-payment called for paymentId: ${paymentId}`);
    
    try {
      const result = await dbManager.deletePayment(paymentId);
      
      if (result.changes === 0) {
        throw new Error("Payment not found");
      }
      
      return { success: true, data: { payment_id: paymentId } };
    } catch (error) {
      console.error("IPC Handler: Error deleting payment:", error);
      return { success: false, error: error.message };
    }
  });

  // Update service status
  ipcMain.handle("db-update-service-status", async (event, accountId, status, suspensionDate, gracePeriodEnd) => {
    try {
      const result = await dbManager.updateServiceStatus(accountId, status, suspensionDate, gracePeriodEnd);
      return result;
    } catch (error) {
      console.error("Error updating service status:", error);
      return { success: false, error: error.message };
    }
  });

  // Update all service statuses
  ipcMain.handle("db-update-all-service-statuses", async () => {
    try {
      const result = await dbManager.updateAllServiceStatuses();
      return result;
    } catch (error) {
      console.error("Error updating all service statuses:", error);
      return { success: false, error: error.message };
    }
  });

  // --- CONNECTION ACTIVITY HANDLERS ---

  // Get connection activity for specific subscriber
  ipcMain.handle("db-get-connection-activity", async (event, accountId, limit = 50) => {
    try {
      const activities = await dbManager.getConnectionActivity(accountId, limit);
      return { success: true, data: activities };
    } catch (error) {
      console.error("Error getting connection activity:", error);
      return { success: false, error: error.message };
    }
  });

  // Get connection activities by date range
  ipcMain.handle("db-get-connection-activity-by-date", async (event, startDate, endDate = null, activityType = null, limit = 1000) => {
    try {
      const activities = await dbManager.getConnectionActivityByDate(startDate, endDate, activityType, limit);
      return { success: true, data: activities };
    } catch (error) {
      console.error("Error getting connection activities by date:", error);
      return { success: false, error: error.message };
    }
  });

  // Get connection activity summary
  ipcMain.handle("db-get-connection-activity-summary", async (event, startDate, endDate = null) => {
    try {
      const summary = await dbManager.getConnectionActivitySummary(startDate, endDate);
      return { success: true, data: summary };
    } catch (error) {
      console.error("Error getting connection activity summary:", error);
      return { success: false, error: error.message };
    }
  });

  // --- PAYMENT REPORT HANDLERS ---

  // Get payments by date range for reporting
  ipcMain.handle("db-get-payments-by-date-range", async (event, startDate, endDate, filters = {}) => {
    try {
      const payments = await dbManager.getPaymentsByDateRange(startDate, endDate, filters);
      return { success: true, data: payments };
    } catch (error) {
      console.error("Error getting payments by date range:", error);
      return { success: false, error: error.message };
    }
  });

  // Get payments summary for date range
  ipcMain.handle("db-get-payments-summary", async (event, startDate, endDate, filters = {}) => {
    try {
      const summary = await dbManager.getPaymentsSummary(startDate, endDate, filters);
      return { success: true, data: summary };
    } catch (error) {
      console.error("Error getting payments summary:", error);
      return { success: false, error: error.message };
    }
  });

  // Get daily payment collections
  ipcMain.handle("db-get-daily-payment-collections", async (event, startDate, endDate, filters = {}) => {
    try {
      const collections = await dbManager.getDailyPaymentCollections(startDate, endDate, filters);
      return { success: true, data: collections };
    } catch (error) {
      console.error("Error getting daily payment collections:", error);
      return { success: false, error: error.message };
    }
  });

  // Get payment method statistics
  ipcMain.handle("db-get-payment-method-stats", async (event, startDate, endDate, filters = {}) => {
    try {
      const stats = await dbManager.getPaymentMethodStats(startDate, endDate, filters);
      return { success: true, data: stats };
    } catch (error) {
      console.error("Error getting payment method stats:", error);
      return { success: false, error: error.message };
    }
  });

  // --- SUBSCRIBER TIMELINE HANDLERS ---

  // Get complete subscriber timeline by subscriber code
  ipcMain.handle("db-get-subscriber-timeline", async (event, subscriberCode) => {
    try {
      const timeline = await dbManager.getSubscriberTimeline(subscriberCode);
      return { success: true, data: timeline };
    } catch (error) {
      console.error("Error getting subscriber timeline:", error);
      return { success: false, error: error.message };
    }
  });

  // Search subscribers by partial code for autocomplete
  ipcMain.handle("db-search-subscriber-codes", async (event, searchTerm) => {
    try {
      const subscribers = await dbManager.searchSubscriberCodes(searchTerm);
      return { success: true, data: subscribers };
    } catch (error) {
      console.error("Error searching subscriber codes:", error);
      return { success: false, error: error.message };
    }
  });

  // Migrate subscribers from MongoDB into local SQLite database
  ipcMain.handle("db-migrate-from-mongo", async (event, options = {}) => {
    try {
      return await dbManager.migrateFromMongo(options);
    } catch (error) {
      console.error("Error migrating from MongoDB:", error);
      return {
        success: false,
        error: error?.message || "Failed to connect or migrate from MongoDB",
      };
    }
  });

  console.log("Database handlers registered successfully");
}

// Cleanup function
function closeDatabaseConnection() {
  if (dbManager) {
    dbManager.close();
    dbManager = null;
  }
}

module.exports = {
  registerDatabaseHandlers,
  closeDatabaseConnection,
};
