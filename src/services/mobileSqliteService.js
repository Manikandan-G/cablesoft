/**
 * Standalone on-device SQLite adapter for Android / iOS via @capacitor-community/sqlite.
 * Implements the same schema, financial math rules, and API surface as electron/database/db.js
 * so CableSoft runs 100% offline on mobile devices.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";

const DirectDb = registerPlugin("DirectDb");
const DB_NAME = "cablesoft_masterdb";

const roundCurrency = (val) =>
  Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;

function formatLocalDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(dateStr);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

class MobileSqliteService {
  constructor() {
    this.sqlite = null;
    this.db = null;
    this.initPromise = null;
  }

  static isNativeMobile() {
    return Capacitor.isNativePlatform();
  }

  async ensureReady() {
    if (this.db) return this.db;
    if (!this.initPromise) {
      this.initPromise = this._init();
    }
    return this.initPromise;
  }

  async _init() {
    // Auto-sync from Documents/CableSoftDB/masterdb.db if permission is granted and file is newer
    try {
      await DirectDb.syncOnStartup();
    } catch (err) {
      console.warn("DirectDb startup sync skipped:", err?.message || err);
    }

    this.sqlite = new SQLiteConnection(CapacitorSQLite);
    const ret = await this.sqlite.checkConnectionsConsistency();
    const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;

    if (ret.result && isConn) {
      this.db = await this.sqlite.retrieveConnection(DB_NAME, false);
    } else {
      this.db = await this.sqlite.createConnection(
        DB_NAME,
        false,
        "no-encryption",
        1,
        false
      );
    }

    await this.db.open();
    await this._createTables();
    await this._ensureMigrations();
    return this.db;
  }

  async getDirectDbStatus() {
    return DirectDb.checkStatus();
  }

  async requestDirectDbPermission() {
    return DirectDb.requestPermission();
  }

  async importMasterDbFromDocuments() {
    if (this.sqlite) {
      try {
        const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;
        if (isConn) {
          await this.sqlite.closeConnection(DB_NAME, false);
        }
      } catch (e) {
        console.warn("Closing SQLite before import:", e?.message || e);
      }
    }
    this.db = null;
    this.initPromise = null;

    const result = await DirectDb.importFromDocuments();
    // Re-open connection against the newly imported masterdb.db
    await this.ensureReady();
    return result;
  }

  async exportMasterDbToDocuments() {
    await this.ensureReady();
    try {
      await this.db.execute("PRAGMA wal_checkpoint(TRUNCATE);");
    } catch (e) {
      // Ignore if DB is in rollback journal mode
    }
    return DirectDb.exportToDocuments();
  }

  async _createTables() {
    const schema = `
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS subscribers (
        account_id          INTEGER PRIMARY KEY AUTOINCREMENT,
        subscriber_name     TEXT,
        street_id           INTEGER,
        connection_id       INTEGER,
        box_no              TEXT,
        area                TEXT,
        street              TEXT,
        advance_amount      REAL DEFAULT 0,
        subscription_amount REAL DEFAULT 0,
        opening_balance     REAL DEFAULT 0,
        account_state       BOOLEAN DEFAULT 1,
        connection_state    BOOLEAN DEFAULT 1,
        service_status      TEXT DEFAULT 'active',
        suspension_date     DATE,
        grace_period_end    DATE,
        billing_cycle_days  INTEGER DEFAULT 30,
        billing_type        TEXT DEFAULT 'postpaid',
        created_on          DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_bill_date      DATE
      );
      CREATE TABLE IF NOT EXISTS bills (
        bill_id              INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id           INTEGER,
        bill_date            DATE NOT NULL,
        billing_period_start DATE NOT NULL,
        billing_period_end   DATE NOT NULL,
        subscription_amount  REAL DEFAULT 0,
        previous_balance     REAL DEFAULT 0,
        total_due            REAL DEFAULT 0,
        paid_amount          REAL DEFAULT 0,
        credit_applied       REAL DEFAULT 0,
        final_amount         REAL DEFAULT 0,
        due_date             DATE,
        overdue_fees         REAL DEFAULT 0,
        status               TEXT DEFAULT 'pending',
        cancelled_at         DATETIME,
        is_cancelled         BOOLEAN DEFAULT 0,
        created_at           DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      );
      CREATE TABLE IF NOT EXISTS payments (
        payment_id       INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id       INTEGER,
        amount           REAL NOT NULL,
        payment_date     DATE NOT NULL,
        payment_method   TEXT DEFAULT 'cash',
        payment_status   TEXT DEFAULT 'completed',
        notes            TEXT,
        remaining_credit REAL DEFAULT 0,
        created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      );
      CREATE TABLE IF NOT EXISTS bill_payments (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        payment_id  INTEGER,
        bill_id     INTEGER,
        amount_paid REAL NOT NULL,
        created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (payment_id) REFERENCES payments (payment_id),
        FOREIGN KEY (bill_id) REFERENCES bills (bill_id)
      );
      CREATE TABLE IF NOT EXISTS items (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        title       TEXT NOT NULL,
        description TEXT,
        category    TEXT,
        price       REAL,
        created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS connection_activity (
        activity_id    INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id     INTEGER NOT NULL,
        activity_type  TEXT NOT NULL,
        previous_state INTEGER,
        new_state      INTEGER NOT NULL,
        reason         TEXT,
        performed_by   TEXT,
        activity_date  DATETIME DEFAULT CURRENT_TIMESTAMP,
        notes          TEXT,
        FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      );
      CREATE INDEX IF NOT EXISTS idx_subscribers_code ON subscribers (street_id, connection_id, account_state);
      CREATE INDEX IF NOT EXISTS idx_subscribers_area_street ON subscribers (area, street);
      CREATE INDEX IF NOT EXISTS idx_bills_account_date ON bills (account_id, bill_date);
      CREATE INDEX IF NOT EXISTS idx_payments_account_date ON payments (account_id, payment_date);
      CREATE INDEX IF NOT EXISTS idx_conn_activity_account ON connection_activity (account_id, activity_date);
    `;
    await this.db.execute(schema);
  }

  async _ensureMigrations() {
    const info = await this._all("PRAGMA table_info(subscribers)");
    const cols = new Set(info.map((c) => c.name));
    if (!cols.has("billing_type")) {
      await this._run(
        "ALTER TABLE subscribers ADD COLUMN billing_type TEXT DEFAULT 'postpaid'"
      );
    }
  }

  async _all(sql, params = []) {
    const db = await this.ensureReady();
    const res = await db.query(sql, params);
    return res.values || [];
  }

  async _get(sql, params = []) {
    const rows = await this._all(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async _run(sql, params = []) {
    const db = await this.ensureReady();
    const res = await db.run(sql, params);
    return {
      changes: res.changes?.changes ?? 0,
      lastID: res.changes?.lastId ?? 0,
    };
  }

  // --- ITEM OPERATIONS ---

  async getAllItems() {
    return this._all("SELECT * FROM items ORDER BY created_at DESC");
  }

  async getItem(id) {
    return this._get("SELECT * FROM items WHERE id = ?", [id]);
  }

  async createItem(itemData) {
    const { title, description, category, price } = itemData;
    const res = await this._run(
      "INSERT INTO items (title, description, category, price) VALUES (?, ?, ?, ?)",
      [title, description || "", category || "", Number(price) || 0]
    );
    return { id: res.lastID, ...itemData };
  }

  async updateItem(id, itemData) {
    const { title, description, category, price } = itemData;
    await this._run(
      "UPDATE items SET title = ?, description = ?, category = ?, price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [title, description || "", category || "", Number(price) || 0, id]
    );
    return { id, ...itemData };
  }

  async deleteItem(id) {
    await this._run("DELETE FROM items WHERE id = ?", [id]);
    return { deleted: true };
  }

  async searchItems(searchTerm) {
    const like = `%${searchTerm}%`;
    return this._all(
      "SELECT * FROM items WHERE title LIKE ? OR description LIKE ? OR category LIKE ? ORDER BY created_at DESC",
      [like, like, like]
    );
  }

  // --- SUBSCRIBER OPERATIONS ---

  _formatSubscriber(row) {
    if (!row) return null;
    return {
      ...row,
      name: row.subscriber_name,
      code: `${row.street_id}-${row.connection_id}`,
      billing_type: row.billing_type || "postpaid",
    };
  }

  async getAllSubscribers(accountState = 1, connectionState = null) {
    let sql = "SELECT * FROM subscribers WHERE account_state = ?";
    const params = [accountState];
    if (connectionState !== null && connectionState !== undefined) {
      sql += " AND connection_state = ?";
      params.push(connectionState);
    }
    sql += " ORDER BY street_id ASC, connection_id ASC";
    const rows = await this._all(sql, params);
    return rows.map((row) => this._formatSubscriber(row));
  }

  async getSubscriberByCode(streetId, connectionId, accountState = 1) {
    const row = await this._get(
      "SELECT * FROM subscribers WHERE street_id = ? AND connection_id = ? AND account_state = ?",
      [streetId, connectionId, accountState]
    );
    return this._formatSubscriber(row);
  }

  async createSubscriber(data) {
    const existing = await this._get(
      "SELECT account_id FROM subscribers WHERE street_id = ? AND connection_id = ? AND account_state = 1",
      [data.street_id, data.connection_id]
    );
    if (existing) {
      throw new Error(
        `Subscriber with code ${data.street_id}-${data.connection_id} already exists`
      );
    }

    const billingType =
      (data.billing_type || "postpaid").toLowerCase() === "prepaid"
        ? "prepaid"
        : "postpaid";

    const res = await this._run(
      `INSERT INTO subscribers (
        subscriber_name, street_id, connection_id, box_no, area, street,
        advance_amount, subscription_amount, opening_balance,
        account_state, connection_state, billing_type, last_bill_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.subscriber_name || "",
        Number(data.street_id) || 0,
        Number(data.connection_id) || 0,
        data.box_no || "",
        data.area || "",
        data.street || "",
        roundCurrency(data.advance_amount),
        roundCurrency(data.subscription_amount),
        roundCurrency(data.opening_balance),
        data.account_state !== undefined ? data.account_state : 1,
        data.connection_state !== undefined ? data.connection_state : 1,
        billingType,
        data.last_bill_date || null,
      ]
    );
    const created = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [res.lastID]);
    return this._formatSubscriber(created);
  }

  async updateSubscriber(accountId, data) {
    const billingType =
      (data.billing_type || "postpaid").toLowerCase() === "prepaid"
        ? "prepaid"
        : "postpaid";

    await this._run(
      `UPDATE subscribers SET
        subscriber_name = ?, street_id = ?, connection_id = ?, box_no = ?,
        area = ?, street = ?, advance_amount = ?, subscription_amount = ?,
        opening_balance = ?, billing_type = ?, last_bill_date = ?
      WHERE account_id = ?`,
      [
        data.subscriber_name || "",
        Number(data.street_id) || 0,
        Number(data.connection_id) || 0,
        data.box_no || "",
        data.area || "",
        data.street || "",
        roundCurrency(data.advance_amount),
        roundCurrency(data.subscription_amount),
        roundCurrency(data.opening_balance),
        billingType,
        data.last_bill_date || null,
        accountId,
      ]
    );
    const updated = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [accountId]);
    return this._formatSubscriber(updated);
  }

  async updateAccountState(accountId, accountState) {
    await this._run(
      "UPDATE subscribers SET account_state = ? WHERE account_id = ?",
      [accountState ? 1 : 0, accountId]
    );
    return this._get("SELECT * FROM subscribers WHERE account_id = ?", [accountId]);
  }

  async updateConnectionState(accountId, connectionState, reason = "Manual update") {
    const sub = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [
      accountId,
    ]);
    if (!sub) throw new Error("Subscriber not found");

    const prevState = Number(sub.connection_state) ? 1 : 0;
    const newState = connectionState ? 1 : 0;

    await this._run(
      "UPDATE subscribers SET connection_state = ?, service_status = ? WHERE account_id = ?",
      [newState, newState === 1 ? "active" : "suspended", accountId]
    );

    if (prevState !== newState) {
      await this._run(
        `INSERT INTO connection_activity (account_id, activity_type, previous_state, new_state, reason)
         VALUES (?, ?, ?, ?, ?)`,
        [
          accountId,
          newState === 1 ? "activate" : "deactivate",
          prevState,
          newState,
          reason,
        ]
      );
    }
    return this._get("SELECT * FROM subscribers WHERE account_id = ?", [accountId]);
  }

  // --- BILLING OPERATIONS ---

  async checkBillDue(accountId) {
    const sub = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [
      accountId,
    ]);
    if (!sub) return { isDue: false, reason: "Subscriber not found" };

    const today = parseLocalDate(formatLocalDate(new Date()));
    const cycleDays = Number(sub.billing_cycle_days) || 30;
    if (!sub.last_bill_date) {
      return {
        isDue: true,
        daysSinceLastBill: null,
        nextBillDate: formatLocalDate(today),
        reason: "No previous bill generated",
      };
    }

    const lastDate = parseLocalDate(sub.last_bill_date);
    const diffDays = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
    const nextDate = addDays(lastDate, cycleDays);
    return {
      isDue: diffDays >= cycleDays,
      daysSinceLastBill: diffDays,
      nextBillDate: formatLocalDate(nextDate),
      reason:
        diffDays >= cycleDays
          ? `Due (${diffDays} days since last bill)`
          : `Next bill on ${formatLocalDate(nextDate)}`,
    };
  }

  async generateBill(accountId) {
    try {
      const sub = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [
        accountId,
      ]);
      if (!sub) return { success: false, error: "Subscriber not found" };
      if (!sub.account_state) {
        return { success: false, error: "Cannot bill a deactivated account" };
      }

      const today = new Date();
      const billDateStr = formatLocalDate(today);
      const cycleDays = Number(sub.billing_cycle_days) || 30;
      const isPrepaid = (sub.billing_type || "postpaid").toLowerCase() === "prepaid";

      const periodStart = sub.last_bill_date
        ? formatLocalDate(addDays(parseLocalDate(sub.last_bill_date), 1))
        : billDateStr;
      const periodEnd = formatLocalDate(addDays(parseLocalDate(periodStart), cycleDays - 1));
      const dueDate = isPrepaid
        ? billDateStr
        : formatLocalDate(addDays(today, cycleDays));

      const subscriptionAmt = roundCurrency(sub.subscription_amount);
      const prevBalance = roundCurrency(sub.opening_balance);
      const creditAvailable = prevBalance < 0 ? roundCurrency(Math.abs(prevBalance)) : 0;
      const prevDebt = prevBalance > 0 ? prevBalance : 0;
      const totalDue = roundCurrency(subscriptionAmt + prevDebt);
      const creditApplied = roundCurrency(Math.min(creditAvailable, subscriptionAmt));
      const finalAmount = roundCurrency(Math.max(0, totalDue - creditApplied));
      const newOpeningBalance = roundCurrency(prevBalance + subscriptionAmt);

      let status = "pending";
      if (finalAmount <= 0) status = "paid";
      else if (creditApplied > 0) status = "partial";

      const res = await this._run(
        `INSERT INTO bills (
          account_id, bill_date, billing_period_start, billing_period_end,
          subscription_amount, previous_balance, total_due, paid_amount,
          credit_applied, final_amount, due_date, status, is_cancelled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          accountId,
          billDateStr,
          periodStart,
          periodEnd,
          subscriptionAmt,
          prevBalance,
          totalDue,
          creditApplied,
          creditApplied,
          finalAmount,
          dueDate,
          status,
        ]
      );

      await this._run(
        "UPDATE subscribers SET opening_balance = ?, last_bill_date = ? WHERE account_id = ?",
        [newOpeningBalance, billDateStr, accountId]
      );

      const bill = await this._get("SELECT * FROM bills WHERE bill_id = ?", [
        res.lastID,
      ]);
      return { success: true, data: bill };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async generateBulkBills(options = {}) {
    try {
      const {
        area = "",
        street = "",
        billing_type = "all",
        onlyDue = true,
        includeInactive = false,
      } = options;

      let subs = await this.getAllSubscribers(1, includeInactive ? null : 1);
      if (area) subs = subs.filter((s) => s.area === area);
      if (street) subs = subs.filter((s) => s.street === street);
      if (billing_type && billing_type !== "all") {
        subs = subs.filter(
          (s) => (s.billing_type || "postpaid").toLowerCase() === billing_type
        );
      }

      const generated = [];
      const skipped = [];
      const failed = [];

      for (const sub of subs) {
        if (onlyDue) {
          const dueCheck = await this.checkBillDue(sub.account_id);
          if (!dueCheck.isDue) {
            skipped.push({
              account_id: sub.account_id,
              code: `${sub.street_id}-${sub.connection_id}`,
              reason: dueCheck.reason,
            });
            continue;
          }
        }
        const res = await this.generateBill(sub.account_id);
        if (res.success) generated.push(res.data);
        else
          failed.push({
            account_id: sub.account_id,
            code: `${sub.street_id}-${sub.connection_id}`,
            error: res.error,
          });
      }

      return {
        success: true,
        data: {
          generatedCount: generated.length,
          skippedCount: skipped.length,
          failedCount: failed.length,
          generated,
          skipped,
          failed,
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async processPayment(paymentData) {
    try {
      const {
        account_id,
        amount,
        payment_date,
        payment_method = "cash",
        notes = "",
      } = paymentData;

      const payAmt = roundCurrency(amount);
      if (!account_id || payAmt <= 0) {
        return { success: false, error: "Valid subscriber and positive amount required" };
      }

      const sub = await this._get("SELECT * FROM subscribers WHERE account_id = ?", [
        account_id,
      ]);
      if (!sub) return { success: false, error: "Subscriber not found" };

      const payDate = payment_date || formatLocalDate(new Date());
      const openBills = await this._all(
        `SELECT * FROM bills
         WHERE account_id = ? AND COALESCE(is_cancelled, 0) = 0 AND status != 'paid'
         ORDER BY bill_date ASC, bill_id ASC`,
        [account_id]
      );

      const pRes = await this._run(
        `INSERT INTO payments (account_id, amount, payment_date, payment_method, payment_status, notes, remaining_credit)
         VALUES (?, ?, ?, ?, 'completed', ?, 0)`,
        [account_id, payAmt, payDate, payment_method, notes]
      );
      const paymentId = pRes.lastID;

      let remaining = payAmt;
      let billsPaid = 0;
      for (const bill of openBills) {
        if (remaining <= 0) break;
        const billOwed = roundCurrency(
          Math.max(0, Number(bill.total_due || 0) - Number(bill.paid_amount || 0))
        );
        if (billOwed <= 0) continue;

        const applied = roundCurrency(Math.min(remaining, billOwed));
        const newPaid = roundCurrency(Number(bill.paid_amount || 0) + applied);
        const newFinal = roundCurrency(
          Math.max(0, Number(bill.total_due || 0) - newPaid)
        );
        const newStatus = newFinal <= 0 ? "paid" : "partial";

        await this._run(
          "UPDATE bills SET paid_amount = ?, final_amount = ?, status = ? WHERE bill_id = ?",
          [newPaid, newFinal, newStatus, bill.bill_id]
        );
        await this._run(
          "INSERT INTO bill_payments (payment_id, bill_id, amount_paid) VALUES (?, ?, ?)",
          [paymentId, bill.bill_id, applied]
        );
        remaining = roundCurrency(remaining - applied);
        billsPaid++;
      }

      const newOpeningBalance = roundCurrency(Number(sub.opening_balance || 0) - payAmt);
      await this._run(
        "UPDATE subscribers SET opening_balance = ? WHERE account_id = ?",
        [newOpeningBalance, account_id]
      );
      await this._run(
        "UPDATE payments SET remaining_credit = ? WHERE payment_id = ?",
        [remaining > 0 ? remaining : 0, paymentId]
      );

      const payment = await this._get("SELECT * FROM payments WHERE payment_id = ?", [
        paymentId,
      ]);
      return { success: true, data: { ...payment, bills_paid: billsPaid } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getBills(accountId) {
    return this._all(
      `SELECT *, (total_due - COALESCE(paid_amount, 0)) as amount_due
       FROM bills
       WHERE account_id = ? AND COALESCE(is_cancelled, 0) = 0
       ORDER BY bill_date DESC, bill_id DESC`,
      [accountId]
    );
  }

  async getAllBills() {
    return this._all(
      `SELECT b.*,
              s.subscriber_name,
              (s.street_id || '-' || s.connection_id) as subscriber_code,
              s.street_id, s.connection_id, s.area, s.street, s.box_no,
              (b.total_due - COALESCE(b.paid_amount, 0)) as amount_due
       FROM bills b
       LEFT JOIN subscribers s ON b.account_id = s.account_id
       WHERE COALESCE(b.is_cancelled, 0) = 0
       ORDER BY b.bill_date DESC, b.bill_id DESC`
    );
  }

  async createBill(billData) {
    try {
      const accountId = billData.account_id;
      const subAmt = roundCurrency(Math.max(0, Number(billData.subscription_amount || 0)));
      if (!accountId || !Number.isFinite(subAmt) || subAmt <= 0) {
        return { success: false, error: "Invalid account or subscription amount" };
      }

      const subscriber = await this._get(
        "SELECT opening_balance FROM subscribers WHERE account_id = ?",
        [accountId]
      );
      if (!subscriber) {
        return { success: false, error: "Subscriber not found" };
      }

      const billDate = String(billData.bill_date || formatLocalDate(new Date())).slice(0, 10);
      const dueDate = billData.due_date ? String(billData.due_date).slice(0, 10) : null;
      const periodStart = billData.billing_period_start
        ? String(billData.billing_period_start).slice(0, 10)
        : billDate;
      const periodEnd = billData.billing_period_end
        ? String(billData.billing_period_end).slice(0, 10)
        : formatLocalDate(addDays(parseLocalDate(billDate) || new Date(), 30));

      const prevBalance = roundCurrency(subscriber.opening_balance || 0);
      const availableCredit = prevBalance < 0 ? roundCurrency(Math.abs(prevBalance)) : 0;
      const creditApplied = roundCurrency(Math.min(subAmt, availableCredit));
      const totalDue = roundCurrency(
        billData.total_due !== undefined ? Number(billData.total_due) : subAmt
      );
      const paidAmount = roundCurrency(
        billData.paid_amount !== undefined ? Number(billData.paid_amount) : creditApplied
      );
      const finalAmount = roundCurrency(Math.max(0, totalDue - paidAmount));
      const status =
        finalAmount <= 0.005 ? "paid" : paidAmount > 0 ? "partial" : "pending";

      const res = await this._run(
        `INSERT INTO bills (
          account_id, bill_date, billing_period_start, billing_period_end,
          subscription_amount, previous_balance, total_due, paid_amount,
          credit_applied, final_amount, due_date, status, is_cancelled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          accountId,
          billDate,
          periodStart,
          periodEnd,
          subAmt,
          prevBalance,
          totalDue,
          paidAmount,
          creditApplied,
          finalAmount,
          dueDate,
          status,
        ]
      );

      await this._run(
        `UPDATE subscribers
         SET opening_balance = ROUND(opening_balance + ?, 2),
             last_bill_date = ?
         WHERE account_id = ?`,
        [subAmt, billDate, accountId]
      );

      const bill = await this._get(
        `SELECT *, (total_due - COALESCE(paid_amount, 0)) as amount_due FROM bills WHERE bill_id = ?`,
        [res.lastID]
      );
      return { success: true, data: bill };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async updateBill(billId, billData) {
    try {
      const currentBill = await this._get(
        `SELECT account_id, total_due as old_total_due, COALESCE(paid_amount, 0) as paid_amount,
                bill_date, due_date, previous_balance, credit_applied
         FROM bills WHERE bill_id = ? AND COALESCE(is_cancelled, 0) = 0`,
        [billId]
      );
      if (!currentBill) {
        return { success: false, error: "Bill not found" };
      }

      const newTotalDue = roundCurrency(
        Math.max(0, Number(billData.amount_due ?? billData.total_due ?? billData.subscription_amount ?? 0))
      );
      const newSubAmt = roundCurrency(
        Math.max(0, Number(billData.subscription_amount ?? newTotalDue))
      );
      const newCredit = roundCurrency(
        Math.max(0, Number(billData.credit_applied ?? currentBill.credit_applied ?? 0))
      );
      const newPrevBal = roundCurrency(
        Number(billData.previous_balance ?? currentBill.previous_balance ?? 0)
      );
      const paidAmt = roundCurrency(currentBill.paid_amount || 0);
      const finalAmount = roundCurrency(Math.max(0, newTotalDue - newCredit));
      const derivedStatus =
        paidAmt >= newTotalDue - 0.005
          ? "paid"
          : paidAmt > 0
          ? "partial"
          : "pending";
      const amountDifference = roundCurrency(
        newTotalDue - Number(currentBill.old_total_due || 0)
      );

      await this._run(
        `UPDATE bills SET
          subscription_amount = ?, bill_date = ?, due_date = ?,
          previous_balance = ?, credit_applied = ?, total_due = ?,
          final_amount = ?, status = ?
         WHERE bill_id = ?`,
        [
          newSubAmt,
          billData.bill_date || currentBill.bill_date,
          billData.due_date || currentBill.due_date,
          newPrevBal,
          newCredit,
          newTotalDue,
          finalAmount,
          derivedStatus,
          billId,
        ]
      );

      if (amountDifference !== 0) {
        await this._run(
          "UPDATE subscribers SET opening_balance = ROUND(opening_balance + ?, 2) WHERE account_id = ?",
          [amountDifference, currentBill.account_id]
        );
      }

      const bill = await this._get(
        `SELECT *, (total_due - COALESCE(paid_amount, 0)) as amount_due FROM bills WHERE bill_id = ?`,
        [billId]
      );
      return { success: true, data: bill };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async deleteBill(billId) {
    return this.cancelBill(billId, "Deleted");
  }

  async cancelBill(billId) {
    try {
      const bill = await this._get("SELECT * FROM bills WHERE bill_id = ?", [billId]);
      if (!bill) return { success: false, error: "Bill not found" };
      if (bill.is_cancelled) return { success: false, error: "Bill already cancelled" };

      await this._run(
        "UPDATE bills SET is_cancelled = 1, status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP WHERE bill_id = ?",
        [billId]
      );
      await this._run(
        `UPDATE subscribers
         SET opening_balance = ROUND(opening_balance - ?, 2),
             last_bill_date = (
               SELECT MAX(bill_date) FROM bills
               WHERE account_id = ? AND COALESCE(is_cancelled, 0) = 0
             )
         WHERE account_id = ?`,
        [roundCurrency(bill.subscription_amount ?? bill.total_due ?? 0), bill.account_id, bill.account_id]
      );
      return { success: true, data: { bill_id: billId, cancelled: true } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getBillById(billId, includeCancelled = false) {
    const sql = includeCancelled
      ? "SELECT * FROM bills WHERE bill_id = ?"
      : "SELECT * FROM bills WHERE bill_id = ? AND COALESCE(is_cancelled, 0) = 0";
    return this._get(sql, [billId]);
  }

  async getBillsByDateRange(startDate, endDate, filters = {}) {
    let sql = `
      SELECT b.*, s.subscriber_name, s.street_id, s.connection_id, s.area, s.street, s.box_no, s.billing_type
      FROM bills b
      LEFT JOIN subscribers s ON b.account_id = s.account_id
      WHERE COALESCE(b.is_cancelled, 0) = 0
        AND b.bill_date >= ? AND b.bill_date <= ?
    `;
    const params = [startDate, endDate];
    if (filters.area) {
      sql += " AND s.area = ?";
      params.push(filters.area);
    }
    if (filters.street) {
      sql += " AND s.street = ?";
      params.push(filters.street);
    }
    if (filters.status && filters.status !== "all") {
      sql += " AND b.status = ?";
      params.push(filters.status);
    }
    if (filters.code && filters.code.includes("-")) {
      const [stId, connId] = filters.code.split("-");
      sql += " AND s.street_id = ? AND s.connection_id = ?";
      params.push(parseInt(stId, 10), parseInt(connId, 10));
    }
    sql += " ORDER BY b.bill_date DESC, b.bill_id DESC";
    return this._all(sql, params);
  }

  async getBillingSummary(startDate, endDate, filters = {}) {
    const bills = await this.getBillsByDateRange(startDate, endDate, filters);
    let total_amount = 0;
    let paid_amount = 0;
    let outstanding_amount = 0;
    let paid_bills = 0;
    let pending_bills = 0;
    let partial_bills = 0;

    for (const b of bills) {
      total_amount += Number(b.total_due || 0);
      paid_amount += Number(b.paid_amount || 0);
      outstanding_amount += Number(b.final_amount || 0);
      if (b.status === "paid") paid_bills++;
      else if (b.status === "partial") partial_bills++;
      else pending_bills++;
    }

    return {
      total_bills: bills.length,
      total_amount: roundCurrency(total_amount),
      paid_amount: roundCurrency(paid_amount),
      outstanding_amount: roundCurrency(outstanding_amount),
      paid_bills,
      pending_bills,
      partial_bills,
    };
  }

  // --- PAYMENT OPERATIONS ---

  async getPayments(accountId) {
    return this._all(
      "SELECT * FROM payments WHERE account_id = ? ORDER BY payment_date DESC, payment_id DESC",
      [accountId]
    );
  }

  async updatePayment(paymentId, paymentData) {
    const oldPayment = await this._get(
      "SELECT * FROM payments WHERE payment_id = ?",
      [paymentId]
    );
    if (!oldPayment) throw new Error("Payment not found");

    const newAmount = roundCurrency(paymentData.amount);
    if (!Number.isFinite(newAmount) || newAmount <= 0) {
      throw new Error("Payment amount must be a positive number");
    }

    const accountId = oldPayment.account_id;
    const diff = roundCurrency(newAmount - Number(oldPayment.amount || 0));

    // Step 1: Revert old bill_payments allocations
    const oldLinks = await this._all(
      "SELECT bill_id, amount_paid FROM bill_payments WHERE payment_id = ?",
      [paymentId]
    );
    for (const link of oldLinks) {
      const bill = await this._get("SELECT * FROM bills WHERE bill_id = ?", [link.bill_id]);
      if (bill && !bill.is_cancelled) {
        const nextPaid = roundCurrency(
          Math.max(0, Number(bill.paid_amount || 0) - Number(link.amount_paid || 0))
        );
        const nextFinal = roundCurrency(
          Math.max(0, Number(bill.total_due || 0) - nextPaid)
        );
        const nextStatus =
          nextPaid >= Number(bill.total_due || 0) - 0.005
            ? "paid"
            : nextPaid > 0
            ? "partial"
            : "pending";
        await this._run(
          "UPDATE bills SET paid_amount = ?, final_amount = ?, status = ? WHERE bill_id = ?",
          [nextPaid, nextFinal, nextStatus, bill.bill_id]
        );
      }
    }
    await this._run("DELETE FROM bill_payments WHERE payment_id = ?", [paymentId]);

    // Step 2: Reallocate newAmount across open bills chronologically
    const openBills = await this._all(
      `SELECT * FROM bills
       WHERE account_id = ? AND COALESCE(is_cancelled, 0) = 0 AND COALESCE(paid_amount, 0) < total_due - 0.005
       ORDER BY bill_date ASC, bill_id ASC`,
      [accountId]
    );
    let remaining = newAmount;
    for (const bill of openBills) {
      if (remaining <= 0.005) break;
      const owed = roundCurrency(
        Math.max(0, Number(bill.total_due || 0) - Number(bill.paid_amount || 0))
      );
      if (owed <= 0) continue;
      const applied = roundCurrency(Math.min(remaining, owed));
      const newPaid = roundCurrency(Number(bill.paid_amount || 0) + applied);
      const newFinal = roundCurrency(Math.max(0, Number(bill.total_due || 0) - newPaid));
      const newStatus = newFinal <= 0.005 ? "paid" : "partial";

      await this._run(
        "UPDATE bills SET paid_amount = ?, final_amount = ?, status = ? WHERE bill_id = ?",
        [newPaid, newFinal, newStatus, bill.bill_id]
      );
      await this._run(
        "INSERT INTO bill_payments (payment_id, bill_id, amount_paid) VALUES (?, ?, ?)",
        [paymentId, bill.bill_id, applied]
      );
      remaining = roundCurrency(remaining - applied);
    }

    const remainingCredit = roundCurrency(Math.max(0, remaining));
    await this._run(
      "UPDATE payments SET amount = ?, payment_date = ?, payment_method = ?, notes = ?, remaining_credit = ? WHERE payment_id = ?",
      [
        newAmount,
        paymentData.payment_date || oldPayment.payment_date,
        paymentData.payment_method || oldPayment.payment_method,
        paymentData.notes ?? oldPayment.notes,
        remainingCredit,
        paymentId,
      ]
    );

    if (diff !== 0) {
      await this._run(
        "UPDATE subscribers SET opening_balance = ROUND(opening_balance - ?, 2) WHERE account_id = ?",
        [diff, accountId]
      );
    }

    return this._get("SELECT * FROM payments WHERE payment_id = ?", [paymentId]);
  }

  async deletePayment(paymentId) {
    const oldPayment = await this._get(
      "SELECT * FROM payments WHERE payment_id = ?",
      [paymentId]
    );
    if (!oldPayment) throw new Error("Payment not found");

    const allocations = await this._all(
      "SELECT * FROM bill_payments WHERE payment_id = ?",
      [paymentId]
    );
    for (const alloc of allocations) {
      const bill = await this._get("SELECT * FROM bills WHERE bill_id = ?", [
        alloc.bill_id,
      ]);
      if (bill) {
        const nextPaid = roundCurrency(
          Math.max(0, Number(bill.paid_amount || 0) - Number(alloc.amount_paid || 0))
        );
        const nextFinal = roundCurrency(
          Math.max(0, Number(bill.total_due || 0) - nextPaid)
        );
        const nextStatus =
          nextFinal <= 0 ? "paid" : nextPaid > 0 ? "partial" : "pending";
        await this._run(
          "UPDATE bills SET paid_amount = ?, final_amount = ?, status = ? WHERE bill_id = ?",
          [nextPaid, nextFinal, nextStatus, bill.bill_id]
        );
      }
    }

    await this._run("DELETE FROM bill_payments WHERE payment_id = ?", [paymentId]);
    await this._run("DELETE FROM payments WHERE payment_id = ?", [paymentId]);
    await this._run(
      "UPDATE subscribers SET opening_balance = ROUND(opening_balance + ?, 2) WHERE account_id = ?",
      [roundCurrency(oldPayment.amount), oldPayment.account_id]
    );

    return { deleted: true };
  }

  // --- SERVICE STATUS & CONNECTION ACTIVITY ---

  async updateServiceStatus(accountId, status, suspensionDate = null, gracePeriodEnd = null) {
    await this._run(
      "UPDATE subscribers SET service_status = ?, suspension_date = ?, grace_period_end = ? WHERE account_id = ?",
      [status, suspensionDate, gracePeriodEnd, accountId]
    );
    return { success: true };
  }

  async updateAllServiceStatuses() {
    return { success: true, data: { updated: 0 } };
  }

  async getConnectionActivity(accountId, limit = 50) {
    return this._all(
      "SELECT * FROM connection_activity WHERE account_id = ? ORDER BY activity_date DESC LIMIT ?",
      [accountId, limit]
    );
  }

  async getConnectionActivityByDate(
    startDate,
    endDate = null,
    activityType = null,
    limit = 1000
  ) {
    let sql = `
      SELECT ca.*, s.subscriber_name, s.street_id, s.connection_id, s.area, s.street, s.box_no
      FROM connection_activity ca
      LEFT JOIN subscribers s ON ca.account_id = s.account_id
      WHERE date(ca.activity_date) >= date(?)
    `;
    const params = [startDate];
    if (endDate) {
      sql += " AND date(ca.activity_date) <= date(?)";
      params.push(endDate);
    }
    if (activityType) {
      sql += " AND ca.activity_type = ?";
      params.push(activityType);
    }
    sql += " ORDER BY ca.activity_date DESC LIMIT ?";
    params.push(limit);
    return this._all(sql, params);
  }

  async getConnectionActivitySummary(startDate, endDate = null) {
    const rows = await this.getConnectionActivityByDate(startDate, endDate);
    let activations = 0;
    let deactivations = 0;
    const subs = new Set();
    for (const r of rows) {
      if (r.activity_type === "activate") activations++;
      else if (r.activity_type === "deactivate") deactivations++;
      subs.add(r.account_id);
    }
    return {
      total_activities: rows.length,
      activations,
      deactivations,
      affected_subscribers: subs.size,
    };
  }

  // --- PAYMENT REPORTS ---

  async getPaymentsByDateRange(startDate, endDate, filters = {}) {
    let sql = `
      SELECT p.*, s.subscriber_name, s.street_id, s.connection_id, s.area, s.street, s.box_no
      FROM payments p
      LEFT JOIN subscribers s ON p.account_id = s.account_id
      WHERE p.payment_date >= ? AND p.payment_date <= ?
    `;
    const params = [startDate, endDate];
    if (filters.area) {
      sql += " AND s.area = ?";
      params.push(filters.area);
    }
    if (filters.street) {
      sql += " AND s.street = ?";
      params.push(filters.street);
    }
    if (filters.payment_method && filters.payment_method !== "all") {
      sql += " AND p.payment_method = ?";
      params.push(filters.payment_method);
    }
    if (filters.code && filters.code.includes("-")) {
      const [stId, connId] = filters.code.split("-");
      sql += " AND s.street_id = ? AND s.connection_id = ?";
      params.push(parseInt(stId, 10), parseInt(connId, 10));
    }
    sql += " ORDER BY p.payment_date DESC, p.payment_id DESC";
    return this._all(sql, params);
  }

  async getPaymentsSummary(startDate, endDate, filters = {}) {
    const rows = await this.getPaymentsByDateRange(startDate, endDate, filters);
    const total_amount = roundCurrency(
      rows.reduce((sum, r) => sum + Number(r.amount || 0), 0)
    );
    return {
      total_payments: rows.length,
      total_amount,
      average_payment: rows.length > 0 ? roundCurrency(total_amount / rows.length) : 0,
    };
  }

  async getDailyPaymentCollections(startDate, endDate, filters = {}) {
    const rows = await this.getPaymentsByDateRange(startDate, endDate, filters);
    const byDate = new Map();
    for (const r of rows) {
      const d = r.payment_date;
      const entry = byDate.get(d) || { payment_date: d, payment_count: 0, total_amount: 0 };
      entry.payment_count++;
      entry.total_amount = roundCurrency(entry.total_amount + Number(r.amount || 0));
      byDate.set(d, entry);
    }
    return Array.from(byDate.values()).sort((a, b) =>
      b.payment_date.localeCompare(a.payment_date)
    );
  }

  async getPaymentMethodStats(startDate, endDate, filters = {}) {
    const rows = await this.getPaymentsByDateRange(startDate, endDate, filters);
    const byMethod = new Map();
    for (const r of rows) {
      const m = r.payment_method || "cash";
      const entry = byMethod.get(m) || { payment_method: m, count: 0, total_amount: 0 };
      entry.count++;
      entry.total_amount = roundCurrency(entry.total_amount + Number(r.amount || 0));
      byMethod.set(m, entry);
    }
    return Array.from(byMethod.values());
  }

  // --- SUBSCRIBER TIMELINE ---

  async getSubscriberTimeline(subscriberCode) {
    if (!subscriberCode || !subscriberCode.includes("-")) return null;
    const [stId, connId] = subscriberCode.split("-");
    const subscriber = await this._get(
      "SELECT * FROM subscribers WHERE street_id = ? AND connection_id = ? ORDER BY account_state DESC LIMIT 1",
      [parseInt(stId, 10), parseInt(connId, 10)]
    );
    if (!subscriber) return null;

    const [bills, payments, activities] = await Promise.all([
      this._all(
        "SELECT * FROM bills WHERE account_id = ? AND COALESCE(is_cancelled, 0) = 0 ORDER BY bill_date DESC",
        [subscriber.account_id]
      ),
      this._all(
        "SELECT * FROM payments WHERE account_id = ? ORDER BY payment_date DESC",
        [subscriber.account_id]
      ),
      this._all(
        "SELECT * FROM connection_activity WHERE account_id = ? ORDER BY activity_date DESC",
        [subscriber.account_id]
      ),
    ]);

    const timeline = [];
    if (subscriber.created_on) {
      timeline.push({
        type: "account_created",
        date: subscriber.created_on,
        title: "Account Created",
        description: `Registered ${subscriber.subscriber_name} (${subscriberCode})`,
      });
    }
    for (const b of bills) {
      timeline.push({
        type: "bill_generated",
        date: b.bill_date,
        title: `Bill #${b.bill_id} Generated`,
        description: `Subscription ₹${b.subscription_amount} · Status: ${b.status}`,
        amount: b.total_due,
      });
    }
    for (const p of payments) {
      timeline.push({
        type: "payment_received",
        date: p.payment_date,
        title: `Payment #${p.payment_id} (${p.payment_method})`,
        description: p.notes || "Payment received",
        amount: p.amount,
      });
    }
    for (const a of activities) {
      timeline.push({
        type:
          a.activity_type === "activate"
            ? "connection_activated"
            : "connection_deactivated",
        date: a.activity_date,
        title:
          a.activity_type === "activate"
            ? "Connection Activated"
            : "Connection Deactivated",
        description: a.reason || "",
      });
    }

    timeline.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    const total_paid = roundCurrency(
      payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
    );

    return {
      subscriber: {
        ...subscriber,
        subscriber_code: `${subscriber.street_id}-${subscriber.connection_id}`,
      },
      summary: {
        total_events: timeline.length,
        total_bills: bills.length,
        total_payments: payments.length,
        total_paid,
        current_balance: roundCurrency(subscriber.opening_balance),
      },
      timeline,
    };
  }

  async searchSubscriberCodes(searchTerm) {
    const like = `%${searchTerm}%`;
    const rows = await this._all(
      `SELECT account_id, subscriber_name, street_id, connection_id, area, street
       FROM subscribers
       WHERE (street_id || '-' || connection_id) LIKE ? OR subscriber_name LIKE ?
       LIMIT 20`,
      [like, like]
    );
    return rows.map((r) => ({
      ...r,
      code: `${r.street_id}-${r.connection_id}`,
    }));
  }

  // --- PORTABLE BACKUP / RESTORE (JSON) ---

  async exportBackupData() {
    const [subscribers, bills, payments, bill_payments, connection_activity] =
      await Promise.all([
        this._all("SELECT * FROM subscribers ORDER BY account_id ASC"),
        this._all("SELECT * FROM bills ORDER BY bill_id ASC"),
        this._all("SELECT * FROM payments ORDER BY payment_id ASC"),
        this._all("SELECT * FROM bill_payments ORDER BY id ASC"),
        this._all("SELECT * FROM connection_activity ORDER BY activity_id ASC"),
      ]);

    return {
      format: "cablesoft-backup-v1",
      exportedAt: new Date().toISOString(),
      counts: {
        subscribers: subscribers.length,
        bills: bills.length,
        payments: payments.length,
        bill_payments: bill_payments.length,
        connection_activity: connection_activity.length,
      },
      tables: {
        subscribers,
        bills,
        payments,
        bill_payments,
        connection_activity,
      },
    };
  }

  async importBackupData(backup) {
    if (!backup || backup.format !== "cablesoft-backup-v1" || !backup.tables) {
      throw new Error("Invalid CableSoft backup file");
    }

    const db = await this.ensureReady();
    await db.execute("PRAGMA foreign_keys = OFF;");
    try {
      await db.execute(`
        DELETE FROM bill_payments;
        DELETE FROM payments;
        DELETE FROM bills;
        DELETE FROM connection_activity;
        DELETE FROM subscribers;
      `);

      for (const s of backup.tables.subscribers || []) {
        await this._run(
          `INSERT INTO subscribers (
            account_id, subscriber_name, street_id, connection_id, box_no,
            area, street, advance_amount, subscription_amount, opening_balance,
            account_state, connection_state, service_status, suspension_date,
            grace_period_end, billing_cycle_days, billing_type, created_on, last_bill_date
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.account_id,
            s.subscriber_name,
            s.street_id,
            s.connection_id,
            s.box_no,
            s.area,
            s.street,
            s.advance_amount ?? 0,
            s.subscription_amount ?? 0,
            s.opening_balance ?? 0,
            s.account_state ?? 1,
            s.connection_state ?? 1,
            s.service_status || "active",
            s.suspension_date || null,
            s.grace_period_end || null,
            s.billing_cycle_days ?? 30,
            s.billing_type || "postpaid",
            s.created_on || null,
            s.last_bill_date || null,
          ]
        );
      }

      for (const b of backup.tables.bills || []) {
        await this._run(
          `INSERT INTO bills (
            bill_id, account_id, bill_date, billing_period_start, billing_period_end,
            subscription_amount, previous_balance, total_due, paid_amount,
            credit_applied, final_amount, due_date, overdue_fees, status,
            cancelled_at, is_cancelled, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            b.bill_id,
            b.account_id,
            b.bill_date,
            b.billing_period_start,
            b.billing_period_end,
            b.subscription_amount ?? 0,
            b.previous_balance ?? 0,
            b.total_due ?? 0,
            b.paid_amount ?? 0,
            b.credit_applied ?? 0,
            b.final_amount ?? 0,
            b.due_date || null,
            b.overdue_fees ?? 0,
            b.status || "pending",
            b.cancelled_at || null,
            b.is_cancelled ?? 0,
            b.created_at || null,
          ]
        );
      }

      for (const p of backup.tables.payments || []) {
        await this._run(
          `INSERT INTO payments (
            payment_id, account_id, amount, payment_date, payment_method,
            payment_status, notes, remaining_credit, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.payment_id,
            p.account_id,
            p.amount,
            p.payment_date,
            p.payment_method || "cash",
            p.payment_status || "completed",
            p.notes || null,
            p.remaining_credit ?? 0,
            p.created_at || null,
          ]
        );
      }

      for (const bp of backup.tables.bill_payments || []) {
        await this._run(
          "INSERT INTO bill_payments (id, payment_id, bill_id, amount_paid, created_at) VALUES (?, ?, ?, ?, ?)",
          [bp.id, bp.payment_id, bp.bill_id, bp.amount_paid, bp.created_at || null]
        );
      }

      for (const ca of backup.tables.connection_activity || []) {
        await this._run(
          `INSERT INTO connection_activity (
            activity_id, account_id, activity_type, previous_state, new_state,
            reason, performed_by, activity_date, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ca.activity_id,
            ca.account_id,
            ca.activity_type,
            ca.previous_state,
            ca.new_state,
            ca.reason || null,
            ca.performed_by || null,
            ca.activity_date || null,
            ca.notes || null,
          ]
        );
      }
    } finally {
      await db.execute("PRAGMA foreign_keys = ON;");
    }

    return {
      restored: true,
      counts: {
        subscribers: (backup.tables.subscribers || []).length,
        bills: (backup.tables.bills || []).length,
        payments: (backup.tables.payments || []).length,
      },
    };
  }
}

const mobileSqliteService = new MobileSqliteService();
export { MobileSqliteService, mobileSqliteService };
export default mobileSqliteService;
