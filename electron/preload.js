const { contextBridge, ipcRenderer } = require("electron");

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // App info
  getVersion: () => ipcRenderer.invoke("app-version"),

  // Database operations
  database: {
    // Item operations
    getAllItems: () => ipcRenderer.invoke("db-get-all-items"),
    getItem: (id) => ipcRenderer.invoke("db-get-item", id),
    createItem: (data) => ipcRenderer.invoke("db-create-item", data),
    updateItem: (id, data) => ipcRenderer.invoke("db-update-item", id, data),
    deleteItem: (id) => ipcRenderer.invoke("db-delete-item", id),
    searchItems: (searchTerm) =>
      ipcRenderer.invoke("db-search-items", searchTerm),

    // Subscriber operations - UPDATED
    getAllSubscribers: (accountState, connectionState) =>
      ipcRenderer.invoke(
        "db-get-all-subscribers",
        accountState,
        connectionState
      ),
    getSubscriberByCode: (streetId, connectionId, accountState) =>
      ipcRenderer.invoke(
        "db-get-subscriber-by-code",
        streetId,
        connectionId,
        accountState
      ),
    createSubscriber: (data) =>
      ipcRenderer.invoke("db-create-subscriber", data),
    updateSubscriber: (accountId, data) =>
      ipcRenderer.invoke("db-update-subscriber", accountId, data),
    updateAccountState: (accountId, accountState) =>
      ipcRenderer.invoke("db-update-account-state", accountId, accountState),
    updateConnectionState: (accountId, connectionState) =>
      ipcRenderer.invoke(
        "db-update-connection-state",
        accountId,
        connectionState
      ),

    // Billing operations
    checkBillDue: (accountId) => ipcRenderer.invoke("db-check-bill-due", accountId),
    generateBill: (accountId) => ipcRenderer.invoke("db-generate-bill", accountId),
    generateBulkBills: (options) => ipcRenderer.invoke("db-generate-bulk-bills", options),
    processPayment: (paymentData) => ipcRenderer.invoke("db-process-payment", paymentData),
    getBills: (accountId) => ipcRenderer.invoke("db-get-bills", accountId),
    getAllBills: () => ipcRenderer.invoke("db-get-all-bills"),
    createBill: (billData) => ipcRenderer.invoke("db-create-bill", billData),
    updateBill: (billId, billData) => ipcRenderer.invoke("db-update-bill", billId, billData),
    deleteBill: (billId) => ipcRenderer.invoke("db-delete-bill", billId),
    cancelBill: (billId, reason) => ipcRenderer.invoke("db-cancel-bill", billId, reason),
    getBillById: (billId, includeCancelled) => ipcRenderer.invoke("db-get-bill-by-id", billId, includeCancelled),
    getBillsByDateRange: (startDate, endDate, filters = {}) => ipcRenderer.invoke("db-get-bills-by-date-range", startDate, endDate, filters),
    getBillingSummary: (startDate, endDate, filters = {}) => ipcRenderer.invoke("db-get-billing-summary", startDate, endDate, filters),
    getPayments: (accountId) => ipcRenderer.invoke("db-get-payments", accountId),
    updatePayment: (paymentId, paymentData) => ipcRenderer.invoke("db-update-payment", paymentId, paymentData),
    deletePayment: (paymentId) => ipcRenderer.invoke("db-delete-payment", paymentId),
    updateServiceStatus: (accountId, status, suspensionDate, gracePeriodEnd) => 
      ipcRenderer.invoke("db-update-service-status", accountId, status, suspensionDate, gracePeriodEnd),
    updateAllServiceStatuses: () => ipcRenderer.invoke("db-update-all-service-statuses"),

    // Connection activity operations
    getConnectionActivity: (accountId, limit = 50) => 
      ipcRenderer.invoke("db-get-connection-activity", accountId, limit),
    getConnectionActivityByDate: (startDate, endDate = null, activityType = null, limit = 1000) => 
      ipcRenderer.invoke("db-get-connection-activity-by-date", startDate, endDate, activityType, limit),
    getConnectionActivitySummary: (startDate, endDate = null) => 
      ipcRenderer.invoke("db-get-connection-activity-summary", startDate, endDate),

    // Payment report operations
    getPaymentsByDateRange: (startDate, endDate, filters = {}) => 
      ipcRenderer.invoke("db-get-payments-by-date-range", startDate, endDate, filters),
    getPaymentsSummary: (startDate, endDate, filters = {}) => 
      ipcRenderer.invoke("db-get-payments-summary", startDate, endDate, filters),
    getDailyPaymentCollections: (startDate, endDate, filters = {}) => 
      ipcRenderer.invoke("db-get-daily-payment-collections", startDate, endDate, filters),
    getPaymentMethodStats: (startDate, endDate, filters = {}) => 
      ipcRenderer.invoke("db-get-payment-method-stats", startDate, endDate, filters),

    // Subscriber timeline operations
    getSubscriberTimeline: (subscriberCode) => 
      ipcRenderer.invoke("db-get-subscriber-timeline", subscriberCode),
    searchSubscriberCodes: (searchTerm) => 
      ipcRenderer.invoke("db-search-subscriber-codes", searchTerm),

    // Built-in MongoDB -> SQLite migration
    migrateFromMongo: (options = {}) =>
      ipcRenderer.invoke("db-migrate-from-mongo", options),
  },

  // System operations
  system: {
    platform: () => ipcRenderer.invoke("system-platform"),
  },

  // Print functionality
  getPrinters: () => ipcRenderer.invoke("app-get-printers"),
  printHTML: (html, options) => ipcRenderer.invoke("app-print-html", html, options),
  print: (options) => ipcRenderer.invoke("app-print", options),

  // Software auto-updater (GitHub Releases)
  updater: {
    getStatus: () => ipcRenderer.invoke("updater-get-status"),
    checkForUpdates: (manual = true) =>
      ipcRenderer.invoke("updater-check", { manual }),
    downloadUpdate: () => ipcRenderer.invoke("updater-download"),
    installUpdate: () => ipcRenderer.invoke("updater-install"),
    onStatus: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on("updater-status", listener);
      return () => ipcRenderer.removeListener("updater-status", listener);
    },
  },
});

// Listen for updates from main process without leaking raw IPC event
contextBridge.exposeInMainWorld("electronUpdates", {
  onDatabaseChange: (callback) => {
    const listener = (_event, ...args) => callback(...args);
    ipcRenderer.on("database-changed", listener);
    return () => ipcRenderer.removeListener("database-changed", listener);
  },
});
