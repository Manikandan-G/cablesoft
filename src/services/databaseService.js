// Service for communicating with Electron's main process via IPC (desktop)
// or on-device SQLite via @capacitor-community/sqlite (Android / iOS).
import { Capacitor } from "@capacitor/core";
import mobileSqliteService from "./mobileSqliteService";

class DatabaseService {
  static isElectron() {
    return typeof window !== "undefined" && Boolean(window.electronAPI?.database);
  }

  static isMobile() {
    return Capacitor.isNativePlatform();
  }

  static isNative() {
    return this.isElectron() || this.isMobile();
  }

  // Invoke a database method and unwrap `{ success, data, error }` -> `data`
  static async _invoke(methodName, args = [], fallback = null) {
    if (this.isElectron()) {
      const result = await window.electronAPI.database[methodName](...args);
      if (result && result.success) {
        return result.data;
      }
      throw new Error(result?.error || `Database operation "${methodName}" failed`);
    }

    if (this.isMobile()) {
      if (typeof mobileSqliteService[methodName] !== "function") {
        if (fallback !== null) return fallback;
        throw new Error(`Mobile database method "${methodName}" is not supported`);
      }
      return mobileSqliteService[methodName](...args);
    }

    if (fallback !== null) return fallback;
    throw new Error("Database API not available");
  }

  // Invoke a database method and return the raw `{ success, data, error }` wrapper
  static async _invokeRaw(methodName, args = []) {
    if (this.isElectron()) {
      return window.electronAPI.database[methodName](...args);
    }

    if (this.isMobile()) {
      if (typeof mobileSqliteService[methodName] !== "function") {
        return {
          success: false,
          error: `Mobile database method "${methodName}" is not supported`,
        };
      }
      return mobileSqliteService[methodName](...args);
    }

    throw new Error("Database API not available");
  }

  // --- ITEM OPERATIONS ---

  static getAllItems() {
    return this._invoke("getAllItems", [], []);
  }

  static getItem(id) {
    return this._invoke("getItem", [id]);
  }

  static createItem(itemData) {
    return this._invoke("createItem", [itemData]);
  }

  static updateItem(id, itemData) {
    return this._invoke("updateItem", [id, itemData]);
  }

  static deleteItem(id) {
    return this._invoke("deleteItem", [id]);
  }

  static searchItems(searchTerm) {
    return this._invoke("searchItems", [searchTerm], []);
  }

  // --- SUBSCRIBER OPERATIONS ---

  static getAllSubscribers(accountState = 1, connectionState = null) {
    return this._invoke("getAllSubscribers", [accountState, connectionState], []);
  }

  static getSubscriberByCode(code, accountState = 1) {
    if (!code || !code.includes("-")) {
      throw new Error("Invalid subscriber code format. Expected streetId-connectionId");
    }
    const [streetId, connectionId] = code.split("-");
    return this._invoke("getSubscriberByCode", [
      parseInt(streetId, 10),
      parseInt(connectionId, 10),
      accountState,
    ]);
  }

  static createSubscriber(subscriberData) {
    return this._invoke("createSubscriber", [subscriberData]);
  }

  static updateSubscriber(accountId, subscriberData) {
    return this._invoke("updateSubscriber", [accountId, subscriberData]);
  }

  static updateAccountState(accountId, accountState) {
    return this._invoke("updateAccountState", [accountId, accountState]);
  }

  static updateConnectionState(accountId, connectionState) {
    return this._invoke("updateConnectionState", [accountId, connectionState]);
  }

  // --- BILLING OPERATIONS ---

  static checkBillDue(accountId) {
    return this._invoke("checkBillDue", [accountId]);
  }

  static generateBill(accountId) {
    return this._invokeRaw("generateBill", [accountId]);
  }

  static generateBulkBills(options) {
    return this._invokeRaw("generateBulkBills", [options]);
  }

  static processPayment(paymentData) {
    return this._invokeRaw("processPayment", [paymentData]);
  }

  static getBills(accountId) {
    return this._invoke("getBills", [accountId], []);
  }

  static getAllBills() {
    return this._invoke("getAllBills", [], []);
  }

  static createBill(billData) {
    return this._invokeRaw("createBill", [billData]);
  }

  static updateBill(billId, billData) {
    return this._invokeRaw("updateBill", [billId, billData]);
  }

  static deleteBill(billId) {
    return this._invokeRaw("deleteBill", [billId]);
  }

  static cancelBill(billId, reason = "") {
    return this._invokeRaw("cancelBill", [billId, reason]);
  }

  static getBillById(billId, includeCancelled = false) {
    return this._invoke("getBillById", [billId, includeCancelled]);
  }

  static getBillsByDateRange(startDate, endDate, filters = {}) {
    return this._invoke("getBillsByDateRange", [startDate, endDate, filters], []);
  }

  static getBillingSummary(startDate, endDate, filters = {}) {
    return this._invoke("getBillingSummary", [startDate, endDate, filters], {
      total_bills: 0,
      total_amount: 0,
      paid_amount: 0,
      outstanding_amount: 0,
    });
  }

  // --- PAYMENT OPERATIONS ---

  static getPayments(accountId) {
    return this._invoke("getPayments", [accountId], []);
  }

  static updatePayment(paymentId, paymentData) {
    return this._invoke("updatePayment", [paymentId, paymentData]);
  }

  static deletePayment(paymentId) {
    return this._invoke("deletePayment", [paymentId]);
  }

  // --- SERVICE STATUS ---

  static updateServiceStatus(accountId, status, suspensionDate = null, gracePeriodEnd = null) {
    return this._invokeRaw("updateServiceStatus", [
      accountId,
      status,
      suspensionDate,
      gracePeriodEnd,
    ]);
  }

  static updateAllServiceStatuses() {
    return this._invokeRaw("updateAllServiceStatuses", []);
  }

  // --- CONNECTION ACTIVITY ---

  static getConnectionActivity(accountId, limit = 50) {
    return this._invoke("getConnectionActivity", [accountId, limit], []);
  }

  static getConnectionActivityByDate(
    startDate,
    endDate = null,
    activityType = null,
    limit = 1000
  ) {
    return this._invoke(
      "getConnectionActivityByDate",
      [startDate, endDate, activityType, limit],
      []
    );
  }

  static getConnectionActivitySummary(startDate, endDate = null) {
    return this._invoke("getConnectionActivitySummary", [startDate, endDate], {
      total_activities: 0,
      activations: 0,
      deactivations: 0,
      affected_subscribers: 0,
    });
  }

  // --- PAYMENT REPORTS ---

  static getPaymentsByDateRange(startDate, endDate, filters = {}) {
    return this._invoke("getPaymentsByDateRange", [startDate, endDate, filters], []);
  }

  static getPaymentsSummary(startDate, endDate, filters = {}) {
    return this._invoke("getPaymentsSummary", [startDate, endDate, filters], {
      total_payments: 0,
      total_amount: 0,
      average_payment: 0,
    });
  }

  static getDailyPaymentCollections(startDate, endDate, filters = {}) {
    return this._invoke("getDailyPaymentCollections", [startDate, endDate, filters], []);
  }

  static getPaymentMethodStats(startDate, endDate, filters = {}) {
    return this._invoke("getPaymentMethodStats", [startDate, endDate, filters], []);
  }

  // --- SUBSCRIBER TIMELINE ---

  static getSubscriberTimeline(subscriberCode) {
    return this._invoke("getSubscriberTimeline", [subscriberCode]);
  }

  static searchSubscriberCodes(searchTerm) {
    return this._invoke("searchSubscriberCodes", [searchTerm], []);
  }

  static migrateFromMongo(options = {}) {
    return this._invokeRaw("migrateFromMongo", [options]);
  }

  // --- PORTABLE BACKUP / RESTORE (PC <-> Android) ---

  static async exportBackupData() {
    if (this.isMobile()) {
      return mobileSqliteService.exportBackupData();
    }
    const [activeSubs, inactiveSubs, bills, payments, activities] = await Promise.all([
      this.getAllSubscribers(1),
      this.getAllSubscribers(0),
      this.getAllBills(),
      this.getPaymentsByDateRange("1970-01-01", "2099-12-31", {}),
      this.getConnectionActivityByDate("1970-01-01", "2099-12-31", null, 100000),
    ]);
    const subscribers = [...(activeSubs || []), ...(inactiveSubs || [])];
    return {
      format: "cablesoft-backup-v1",
      exportedAt: new Date().toISOString(),
      counts: {
        subscribers: subscribers.length,
        bills: (bills || []).length,
        payments: (payments || []).length,
        bill_payments: 0,
        connection_activity: (activities || []).length,
      },
      tables: {
        subscribers,
        bills: bills || [],
        payments: payments || [],
        bill_payments: [],
        connection_activity: activities || [],
      },
    };
  }

  static async importBackupData(backup) {
    if (this.isMobile()) {
      return mobileSqliteService.importBackupData(backup);
    }
    throw new Error("Backup restore is currently supported on the mobile app");
  }
}

class AppService {
  static async getVersion() {
    if (DatabaseService.isElectron()) {
      return window.electronAPI.getVersion();
    }
    if (DatabaseService.isMobile()) {
      return "3.0.5 (Android)";
    }
    return "Browser Mode";
  }

  static async getPlatform() {
    if (DatabaseService.isElectron()) {
      return window.electronAPI.system.platform();
    }
    if (DatabaseService.isMobile()) {
      return Capacitor.getPlatform();
    }
    return "browser";
  }
}

const isPresent = (val) => val !== undefined && val !== null && val !== "";

class ValidationUtils {
  static validateItem(itemData) {
    const errors = [];

    if (!itemData.title || itemData.title.trim() === "") {
      errors.push("Title is required");
    }

    if (itemData.title && itemData.title.length > 255) {
      errors.push("Title must be less than 255 characters");
    }

    if (isPresent(itemData.price) && isNaN(parseFloat(itemData.price))) {
      errors.push("Price must be a valid number");
    }

    if (isPresent(itemData.price) && parseFloat(itemData.price) < 0) {
      errors.push("Price cannot be negative");
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  static validateSubscriber(subscriberData) {
    const errors = [];
    const name = String(subscriberData.subscriber_name ?? "").trim();
    const code = String(subscriberData.code ?? "").trim();
    const boxNo = String(subscriberData.box_no ?? "").trim();
    const area = String(subscriberData.area ?? "").trim();
    const street = String(subscriberData.street ?? "").trim();

    if (!name) {
      errors.push("Subscriber name is required");
    }

    if (!code || !/^\d+-\d+$/.test(code)) {
      errors.push("Code is required in format: street_id-connection_id");
    }

    if (!boxNo) {
      errors.push("Box number is required");
    }

    if (!area) {
      errors.push("Area is required");
    }

    if (!street) {
      errors.push("Street is required");
    }

    if (
      isPresent(subscriberData.advance_amount) &&
      isNaN(parseFloat(subscriberData.advance_amount))
    ) {
      errors.push("Advance amount must be a valid number");
    }

    if (
      isPresent(subscriberData.subscription_amount) &&
      isNaN(parseFloat(subscriberData.subscription_amount))
    ) {
      errors.push("Subscription amount must be a valid number");
    }

    if (
      isPresent(subscriberData.opening_balance) &&
      isNaN(parseFloat(subscriberData.opening_balance))
    ) {
      errors.push("Opening balance must be a valid number");
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  static cleanItemData(itemData) {
    return {
      title: String(itemData.title ?? "").trim(),
      description: String(itemData.description ?? "").trim(),
      category: String(itemData.category ?? "").trim(),
      price: isPresent(itemData.price) ? parseFloat(itemData.price) : 0,
    };
  }

  static cleanSubscriberData(subscriberData) {
    const [streetId, connectionId] = String(subscriberData.code ?? "").trim().split("-");

    return {
      subscriber_name: String(subscriberData.subscriber_name ?? "").trim(),
      street_id: parseInt(streetId, 10) || 0,
      connection_id: parseInt(connectionId, 10) || 0,
      box_no: String(subscriberData.box_no ?? "").trim(),
      area: String(subscriberData.area ?? "").trim(),
      street: String(subscriberData.street ?? "").trim(),
      advance_amount: isPresent(subscriberData.advance_amount)
        ? parseFloat(subscriberData.advance_amount)
        : 0,
      subscription_amount: isPresent(subscriberData.subscription_amount)
        ? parseFloat(subscriberData.subscription_amount)
        : 0,
      opening_balance: isPresent(subscriberData.opening_balance)
        ? parseFloat(subscriberData.opening_balance)
        : 0,
      last_bill_date: subscriberData.last_bill_date || null,
      billing_type:
        String(subscriberData.billing_type || "postpaid").toLowerCase() === "prepaid"
          ? "prepaid"
          : "postpaid",
      account_state:
        subscriberData.account_state !== undefined
          ? subscriberData.account_state
          : 1,
      connection_state:
        subscriberData.connection_state !== undefined
          ? subscriberData.connection_state
          : 1,
    };
  }
}

export { DatabaseService, AppService, ValidationUtils };
export default DatabaseService;
