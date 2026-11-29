const sqlite3 =
  process.env.NODE_ENV === "development"
    ? require("sqlite3").verbose()
    : require("sqlite3");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { app } = require("electron");

const roundCurrency = (val) => Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;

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

class DatabaseManager {
  constructor() {
    this.db = null;
    this.ready = this.init();
  }

  init() {
    return new Promise((resolve, reject) => {
      try {
        // Use Electron's OS-aware Documents path (handles OneDrive / localized Windows folders)
        const documentsDir =
          app && typeof app.getPath === "function"
            ? app.getPath("documents")
            : path.join(os.homedir(), "Documents");
        const dbDir = path.join(documentsDir, "CableSoftDB");

        if (!fs.existsSync(dbDir)) {
          fs.mkdirSync(dbDir, { recursive: true });
        }

        const dbPath = path.join(dbDir, "masterdb.db");
        this.dbPath = dbPath;

        this.db = new sqlite3.Database(dbPath, (err) => {
          if (err) {
            console.error("Database connection failed:", err);
            reject(err);
            return;
          }

          this.configurePragmas()
            .then(() => this.createTables())
            .then(() => this.ensureSchemaMigrations())
            .then(() => resolve())
            .catch(reject);
        });
      } catch (error) {
        console.error("Database initialization failed:", error);
        reject(error);
      }
    });
  }

  configurePragmas() {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run("PRAGMA journal_mode = WAL");
        this.db.run("PRAGMA foreign_keys = ON");
        this.db.run("PRAGMA busy_timeout = 5000");
        this.db.run("PRAGMA synchronous = NORMAL", (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    });
  }

  createTables() {
    const createSubscriberTable = `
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
      )
    `;

    const createBillsTable = `
      CREATE TABLE IF NOT EXISTS bills (
          bill_id             INTEGER PRIMARY KEY AUTOINCREMENT,
          account_id          INTEGER,
          bill_date           DATE NOT NULL,
          billing_period_start DATE NOT NULL,
          billing_period_end  DATE NOT NULL,
          subscription_amount REAL DEFAULT 0,
          previous_balance    REAL DEFAULT 0,
          total_due           REAL DEFAULT 0,
          paid_amount         REAL DEFAULT 0,
          credit_applied      REAL DEFAULT 0,
          final_amount        REAL DEFAULT 0,
          due_date            DATE,
          overdue_fees        REAL DEFAULT 0,
          status              TEXT DEFAULT 'pending',
          cancelled_at        DATETIME,
          is_cancelled        BOOLEAN DEFAULT 0,
          created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      )
    `;

    const createPaymentsTable = `
      CREATE TABLE IF NOT EXISTS payments (
          payment_id          INTEGER PRIMARY KEY AUTOINCREMENT,
          account_id          INTEGER,
          amount              REAL NOT NULL,
          payment_date        DATE NOT NULL,
          payment_method      TEXT DEFAULT 'cash',
          payment_status      TEXT DEFAULT 'completed',
          notes               TEXT,
          remaining_credit    REAL DEFAULT 0,
          created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      )
    `;

    const createBillPaymentsTable = `
      CREATE TABLE IF NOT EXISTS bill_payments (
          id                  INTEGER PRIMARY KEY AUTOINCREMENT,
          payment_id          INTEGER,
          bill_id             INTEGER,
          amount_paid         REAL NOT NULL,
          created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (payment_id) REFERENCES payments (payment_id),
          FOREIGN KEY (bill_id) REFERENCES bills (bill_id)
      )
    `;

    const createItemsTable = `
      CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT,
        price REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const createConnectionActivityTable = `
      CREATE TABLE IF NOT EXISTS connection_activity (
        activity_id         INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id          INTEGER NOT NULL,
        activity_type       TEXT NOT NULL, -- 'activate' or 'deactivate'
        previous_state      INTEGER, -- 0 or 1 (previous connection_state)
        new_state           INTEGER NOT NULL, -- 0 or 1 (new connection_state)
        reason              TEXT, -- reason for the change (e.g., 'payment received', 'non-payment', 'technical issue')
        performed_by        TEXT, -- user who made the change (optional)
        activity_date       DATETIME DEFAULT CURRENT_TIMESTAMP,
        notes               TEXT, -- additional notes
        FOREIGN KEY (account_id) REFERENCES subscribers (account_id)
      )
    `;

    // Execute table and index creation sequentially and resolve when complete
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run(createSubscriberTable);
        this.db.run(createBillsTable);
        this.db.run(createPaymentsTable);
        this.db.run(createBillPaymentsTable);
        this.db.run(createItemsTable);
        this.db.run(createConnectionActivityTable);

        // Secondary indexes to eliminate full table scans on hot filters/joins/sorts
        const indexes = [
          "CREATE INDEX IF NOT EXISTS idx_subscribers_state ON subscribers (account_state, connection_state)",
          "CREATE INDEX IF NOT EXISTS idx_subscribers_code ON subscribers (street_id, connection_id)",
          "CREATE INDEX IF NOT EXISTS idx_subscribers_area_street ON subscribers (area, street)",
          "CREATE INDEX IF NOT EXISTS idx_bills_account_active_date ON bills (account_id, is_cancelled, bill_date)",
          "CREATE INDEX IF NOT EXISTS idx_bills_active_date ON bills (is_cancelled, bill_date)",
          "CREATE INDEX IF NOT EXISTS idx_bills_due_date ON bills (due_date)",
          "CREATE INDEX IF NOT EXISTS idx_payments_account_date ON payments (account_id, payment_date)",
          "CREATE INDEX IF NOT EXISTS idx_payments_date_method ON payments (payment_date, payment_method)",
          "CREATE INDEX IF NOT EXISTS idx_bill_payments_payment ON bill_payments (payment_id)",
          "CREATE INDEX IF NOT EXISTS idx_bill_payments_bill ON bill_payments (bill_id)",
          "CREATE INDEX IF NOT EXISTS idx_connection_activity_account_date ON connection_activity (account_id, activity_date)",
          "CREATE INDEX IF NOT EXISTS idx_connection_activity_date_type ON connection_activity (activity_date, activity_type)",
        ];

        indexes.forEach((sql, idx) => {
          if (idx === indexes.length - 1) {
            this.db.run(sql, (err) => {
              if (err) reject(err);
              else resolve();
            });
          } else {
            this.db.run(sql);
          }
        });
      });
    });
  }

  // Safe idempotent schema migrations for existing SQLite databases
  ensureSchemaMigrations() {
    return new Promise((resolve, reject) => {
      this.db.all(`PRAGMA table_info(subscribers)`, [], (err, columns) => {
        if (err) {
          reject(err);
          return;
        }
        const hasBillingType = (columns || []).some(
          (col) => col.name === "billing_type"
        );
        if (hasBillingType) {
          resolve();
          return;
        }
        this.db.run(
          `ALTER TABLE subscribers ADD COLUMN billing_type TEXT DEFAULT 'postpaid'`,
          [],
          (alterErr) => {
            if (alterErr) {
              reject(alterErr);
              return;
            }
            this.db.run(
              `UPDATE subscribers SET billing_type = 'postpaid' WHERE billing_type IS NULL`,
              [],
              (updErr) => {
                if (updErr) reject(updErr);
                else resolve();
              }
            );
          }
        );
      });
    });
  }

  // Database operation methods for items
  getAllItems() {
    return new Promise((resolve, reject) => {
      this.db.all(
        "SELECT * FROM items ORDER BY created_at DESC",
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  getItem(id) {
    return new Promise((resolve, reject) => {
      this.db.get("SELECT * FROM items WHERE id = ?", [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  createItem(data) {
    return new Promise((resolve, reject) => {
      const { title, description, category, price } = data;
      this.db.run(
        "INSERT INTO items (title, description, category, price) VALUES (?, ?, ?, ?)",
        [title, description, category, price],
        function (err) {
          if (err) reject(err);
          else resolve({ lastInsertRowid: this.lastID, changes: this.changes });
        }
      );
    });
  }

  updateItem(id, data) {
    return new Promise((resolve, reject) => {
      const { title, description, category, price } = data;
      this.db.run(
        "UPDATE items SET title = ?, description = ?, category = ?, price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [title, description, category, price, id],
        function (err) {
          if (err) reject(err);
          else resolve({ changes: this.changes });
        }
      );
    });
  }

  deleteItem(id) {
    return new Promise((resolve, reject) => {
      this.db.run("DELETE FROM items WHERE id = ?", [id], function (err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  searchItems(searchTerm) {
    return new Promise((resolve, reject) => {
      const query = `
      SELECT * FROM items 
      WHERE title LIKE ? OR description LIKE ? OR category LIKE ?
      ORDER BY created_at DESC
    `;
      const searchPattern = `%${searchTerm}%`;

      this.db.all(
        query,
        [searchPattern, searchPattern, searchPattern],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // --- SUBSCRIBER DATABASE OPERATIONS ---

  getAllSubscribers(account_state = 1, connection_state = null) {
    return new Promise((resolve, reject) => {
      let query = `SELECT * FROM subscribers WHERE account_state = ?`;
      let params = [account_state];
      
      if (connection_state !== null) {
        query += ` AND connection_state = ?`;
        params.push(connection_state);
      }
      
      query += ` ORDER BY street_id ASC, connection_id ASC`;
      
      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  getSubscriber(accountId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        "SELECT * FROM subscribers WHERE account_id = ?",
        [accountId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  getSubscriberByCode(streetIdOrCode, connectionId, accountState = 1) {
    return new Promise((resolve, reject) => {
      // If only one parameter is provided and it contains a hyphen, treat it as a code (e.g., "1A-001")
      if (arguments.length === 1 && typeof streetIdOrCode === 'string' && streetIdOrCode.includes('-')) {
        const [streetId, connId] = streetIdOrCode.split('-');
        this.db.get(
          `SELECT *, (street_id || '-' || connection_id) as code FROM subscribers 
           WHERE street_id = ? AND connection_id = ? AND account_state = 1`,
          [streetId, connId],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          }
        );
      } else {
        // Original behavior - separate parameters
        this.db.get(
          `SELECT *, (street_id || '-' || connection_id) as code FROM subscribers 
           WHERE street_id = ? AND connection_id = ? AND account_state = ?`,
          [streetIdOrCode, connectionId, accountState],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          }
        );
      }
    });
  }

  createSubscriber(data) {
    return new Promise((resolve, reject) => {
      const {
        subscriber_name,
        street_id,
        connection_id,
        box_no,
        area,
        street,
        advance_amount,
        subscription_amount,
        opening_balance,
        last_bill_date,
        account_state = 1,
        connection_state = 1,
        billing_type = "postpaid",
      } = data;

      const normalizedBillingType =
        billing_type === "prepaid" ? "prepaid" : "postpaid";

      this.db.run(
        `INSERT INTO subscribers 
        (subscriber_name, street_id, connection_id, box_no, area, street, 
         advance_amount, subscription_amount, opening_balance, last_bill_date, 
         account_state, connection_state, billing_type) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          subscriber_name,
          street_id,
          connection_id,
          box_no,
          area,
          street,
          advance_amount,
          subscription_amount,
          opening_balance,
          last_bill_date,
          account_state,
          connection_state,
          normalizedBillingType,
        ],
        function (err) {
          if (err) reject(err);
          else resolve({ lastInsertRowid: this.lastID, changes: this.changes });
        }
      );
    });
  }

  updateSubscriber(accountId, data) {
    return new Promise((resolve, reject) => {
      const {
        subscriber_name,
        street_id,
        connection_id,
        box_no,
        area,
        street,
        advance_amount,
        subscription_amount,
        opening_balance,
        last_bill_date,
        billing_type = "postpaid",
      } = data;

      const normalizedBillingType =
        billing_type === "prepaid" ? "prepaid" : "postpaid";

      this.db.run(
        `UPDATE subscribers SET 
        subscriber_name = ?, street_id = ?, connection_id = ?, box_no = ?, 
        area = ?, street = ?, advance_amount = ?, subscription_amount = ?, 
        opening_balance = ?, last_bill_date = ?, billing_type = ?
        WHERE account_id = ?`,
        [
          subscriber_name,
          street_id,
          connection_id,
          box_no,
          area,
          street,
          advance_amount,
          subscription_amount,
          opening_balance,
          last_bill_date,
          normalizedBillingType,
          accountId,
        ],
        function (err) {
          if (err) reject(err);
          else resolve({ changes: this.changes });
        }
      );
    });
  }

  updateAccountState(accountId, accountState) {
    return new Promise((resolve, reject) => {
      this.db.run(
        "UPDATE subscribers SET account_state = ? WHERE account_id = ?",
        [accountState, accountId],
        function (err) {
          if (err) reject(err);
          else resolve({ changes: this.changes });
        }
      );
    });
  }

  updateConnectionState(accountId, connectionState) {
    console.log(`Database: updateConnectionState called with accountId: ${accountId}, connectionState: ${connectionState}`);
    
    return new Promise((resolve, reject) => {
      console.log(`Database: Executing SQL update...`);
      this.db.run(
        "UPDATE subscribers SET connection_state = ? WHERE account_id = ?",
        [connectionState, accountId],
        function (err) {
          if (err) {
            console.error("Database: SQL error:", err);
            reject(err);
          } else {
            console.log(`Database: SQL executed successfully. Changes: ${this.changes}`);
            resolve({ changes: this.changes });
          }
        }
      );
    });
  }

  // --- BILLING DATABASE OPERATIONS ---

  // Generate receipt number
  generateReceiptNumber() {
    const date = new Date();
    const timestamp = date.getTime().toString().slice(-8);
    return `RCP${timestamp}`;
  }

  // Check if bill is due for a subscriber
  checkBillDue(accountId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT account_id, last_bill_date, billing_cycle_days, service_status, opening_balance, subscription_amount
         FROM subscribers WHERE account_id = ?`,
        [accountId],
        (err, row) => {
          if (err) reject(err);
          else {
            if (!row) {
              resolve({ isDue: false, reason: "Subscriber not found" });
              return;
            }

            const today = parseLocalDate(formatLocalDate(new Date()));
            const lastBillDate = row.last_bill_date
              ? parseLocalDate(row.last_bill_date)
              : new Date(1900, 0, 1);
            const daysSinceLastBill = Math.round(
              (today - lastBillDate) / (1000 * 60 * 60 * 24)
            );
            const billingCycleDays = row.billing_cycle_days || 30;

            resolve({
              isDue: daysSinceLastBill >= billingCycleDays,
              daysSinceLastBill,
              billingCycleDays,
              subscriber: row
            });
          }
        }
      );
    });
  }

  // Generate bill for a subscriber (preserves excess credit & avoids double-counting arrears)
  generateBill(accountId) {
    return new Promise((resolve, reject) => {
      this.checkBillDue(accountId).then((billCheck) => {
        if (!billCheck.isDue) {
          resolve({ success: false, message: "Bill not due yet", data: billCheck });
          return;
        }

        const subscriber = billCheck.subscriber;
        const today = new Date();
        const todayStr = formatLocalDate(today);
        const lastBillDate = subscriber.last_bill_date
          ? parseLocalDate(subscriber.last_bill_date)
          : new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const billingPeriodStart = new Date(lastBillDate);
        const billingPeriodEnd = new Date(billingPeriodStart);
        billingPeriodEnd.setDate(billingPeriodEnd.getDate() + (subscriber.billing_cycle_days || 30));

        const dueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const isPrepaid = subscriber.billing_type === "prepaid";
        if (!isPrepaid) {
          dueDate.setDate(dueDate.getDate() + (subscriber.billing_cycle_days || 30));
        }

        // Each bill's total_due is this cycle's subscription charge only.
        // previous_balance is stored for reference; available credit (< 0) pays down this bill.
        const subscriptionAmount = roundCurrency(subscriber.subscription_amount || 0);
        const previousBalance = roundCurrency(subscriber.opening_balance || 0);
        const creditApplied =
          previousBalance < 0
            ? roundCurrency(Math.min(subscriptionAmount, Math.abs(previousBalance)))
            : 0;
        const finalAmount = roundCurrency(Math.max(0, subscriptionAmount - creditApplied));
        const billStatus =
          creditApplied >= subscriptionAmount - 0.005
            ? "paid"
            : creditApplied > 0
            ? "partial"
            : "pending";
        const newBalance = roundCurrency(previousBalance + subscriptionAmount);

        const db = this.db;
        db.serialize(() => {
          db.run("BEGIN TRANSACTION");
          db.run(
            `INSERT INTO bills 
             (account_id, bill_date, billing_period_start, billing_period_end, 
              subscription_amount, previous_balance, total_due, paid_amount, credit_applied, 
              final_amount, due_date, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              accountId,
              todayStr,
              formatLocalDate(billingPeriodStart),
              formatLocalDate(billingPeriodEnd),
              subscriptionAmount,
              previousBalance,
              subscriptionAmount,
              creditApplied,
              creditApplied,
              finalAmount,
              formatLocalDate(dueDate),
              billStatus,
            ],
            function(err) {
              if (err) {
                db.run("ROLLBACK");
                reject(err);
                return;
              }
              const billId = this.lastID;

              db.run(
                `UPDATE subscribers SET opening_balance = ?, last_bill_date = ? WHERE account_id = ?`,
                [newBalance, todayStr, accountId],
                (updateErr) => {
                  if (updateErr) {
                    db.run("ROLLBACK");
                    reject(updateErr);
                    return;
                  }
                  db.run("COMMIT", (commitErr) => {
                    if (commitErr) {
                      db.run("ROLLBACK");
                      reject(commitErr);
                    } else {
                      resolve({
                        success: true,
                        billId,
                        finalAmount,
                        creditApplied,
                        newBalance,
                      });
                    }
                  });
                }
              );
            }
          );
        });
      }).catch(reject);
    });
  }

  // Process payment - validates amount, reads live bill due inside transaction, persists remaining_credit
  processPayment(paymentData) {
    return new Promise((resolve, reject) => {
      const {
        account_id,
        amount,
        payment_method = 'cash',
        payment_date,
        notes = '',
        bills = []
      } = paymentData;

      const parsedAmount = roundCurrency(amount);
      if (!account_id || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        reject({ success: false, error: 'Payment amount must be a positive number' });
        return;
      }

      if (bills && bills.length > 0) {
        for (let i = 0; i < bills.length; i++) {
          const bill = bills[i];
          if (!bill || !bill.bill_id) {
            reject({ success: false, error: 'Invalid bill data provided' });
            return;
          }
        }
      }

      const formattedDate = payment_date
        ? String(payment_date).split('T')[0]
        : formatLocalDate(new Date());
      const db = this.db;

      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.run(
          `INSERT INTO payments 
           (account_id, amount, payment_method, payment_date, notes, remaining_credit)
           VALUES (?, ?, ?, ?, ?, 0)`,
          [account_id, parsedAmount, payment_method, formattedDate, notes],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              reject({ success: false, error: err.message });
              return;
            }

            const paymentId = this.lastID;
            let remainingAmount = parsedAmount;
            let billsPaid = 0;
            const processedBills = [];

            const processBill = (billIndex) => {
              if (billIndex >= bills.length || remainingAmount <= 0.005) {
                const finalCredit = roundCurrency(Math.max(0, remainingAmount));

                db.run(
                  `UPDATE payments SET remaining_credit = ? WHERE payment_id = ?`,
                  [finalCredit, paymentId],
                  (creditErr) => {
                    if (creditErr) {
                      db.run('ROLLBACK');
                      reject({ success: false, error: creditErr.message });
                      return;
                    }

                    db.run(
                      `UPDATE subscribers SET opening_balance = ROUND(opening_balance - ?, 2) WHERE account_id = ?`,
                      [parsedAmount, account_id],
                      (balanceErr) => {
                        if (balanceErr) {
                          db.run('ROLLBACK');
                          reject({ success: false, error: balanceErr.message });
                          return;
                        }

                        db.run('COMMIT', (commitErr) => {
                          if (commitErr) {
                            db.run('ROLLBACK');
                            reject({ success: false, error: commitErr.message });
                            return;
                          }
                          resolve({
                            success: true,
                            data: {
                              payment_id: paymentId,
                              amount: parsedAmount,
                              payment_method: payment_method,
                              payment_date: formattedDate,
                              notes: notes,
                              bills_paid: billsPaid,
                              remaining_credit: finalCredit,
                              processed_bills: processedBills
                            }
                          });
                        });
                      }
                    );
                  }
                );
                return;
              }

              const bill = bills[billIndex];
              if (!bill || !bill.bill_id) {
                processBill(billIndex + 1);
                return;
              }

              // Read live bill state from DB inside the transaction to prevent stale overpayment
              db.get(
                `SELECT total_due, COALESCE(paid_amount, 0) as paid_amount
                 FROM bills
                 WHERE bill_id = ? AND account_id = ? AND is_cancelled = 0`,
                [bill.bill_id, account_id],
                (readErr, liveBill) => {
                  if (readErr) {
                    db.run('ROLLBACK');
                    reject({ success: false, error: readErr.message });
                    return;
                  }
                  if (!liveBill) {
                    processBill(billIndex + 1);
                    return;
                  }

                  const billAmountDue = roundCurrency(
                    Math.max(0, (liveBill.total_due || 0) - (liveBill.paid_amount || 0))
                  );
                  const paymentForBill = roundCurrency(Math.min(remainingAmount, billAmountDue));

                  if (paymentForBill > 0) {
                    db.run(
                      `INSERT INTO bill_payments (payment_id, bill_id, amount_paid)
                       VALUES (?, ?, ?)`,
                      [paymentId, bill.bill_id, paymentForBill],
                      (billPaymentErr) => {
                        if (billPaymentErr) {
                          db.run('ROLLBACK');
                          reject({ success: false, error: billPaymentErr.message });
                          return;
                        }

                        const newPaid = roundCurrency((liveBill.paid_amount || 0) + paymentForBill);
                        const newStatus =
                          newPaid >= (liveBill.total_due || 0) - 0.005
                            ? 'paid'
                            : newPaid > 0
                            ? 'partial'
                            : 'pending';

                        db.run(
                          `UPDATE bills 
                           SET paid_amount = ?, status = ?
                           WHERE bill_id = ?`,
                          [newPaid, newStatus, bill.bill_id],
                          (billUpdateErr) => {
                            if (billUpdateErr) {
                              db.run('ROLLBACK');
                              reject({ success: false, error: billUpdateErr.message });
                              return;
                            }

                            remainingAmount = roundCurrency(remainingAmount - paymentForBill);
                            const billFullyPaid = newStatus === 'paid';
                            if (billFullyPaid) {
                              billsPaid++;
                            }
                            processedBills.push({
                              bill_id: bill.bill_id,
                              amount_paid: paymentForBill,
                              fully_paid: billFullyPaid
                            });

                            processBill(billIndex + 1);
                          }
                        );
                      }
                    );
                  } else {
                    processBill(billIndex + 1);
                  }
                }
              );
            };

            processBill(0);
          }
        );
      });
    });
  }

  // Get all bills for an account - excludes cancelled bills
  getBills(accountId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT *, 
         (total_due - paid_amount) as amount_due
         FROM bills 
         WHERE account_id = ? AND is_cancelled = 0 
         ORDER BY bill_date DESC`,
        [accountId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // Get all bills (for billing page) - excludes cancelled bills
  getAllBills() {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT 
          b.*,
          s.subscriber_name,
          (s.street_id || '-' || s.connection_id) as subscriber_code,
          (b.total_due - b.paid_amount) as amount_due
         FROM bills b 
         LEFT JOIN subscribers s ON b.account_id = s.account_id 
         WHERE b.is_cancelled = 0
         ORDER BY b.bill_date DESC`,
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // Create new bill - records only this cycle's charge (no double-counting opening_balance)
  createBill(billData) {
    return new Promise((resolve, reject) => {
      const {
        account_id,
        subscription_amount,
        bill_date,
        due_date,
      } = billData;

      const subAmt = roundCurrency(Math.max(0, Number(subscription_amount || 0)));
      if (!account_id || !Number.isFinite(subAmt) || subAmt <= 0) {
        reject(new Error('Invalid account or subscription amount'));
        return;
      }

      const db = this.db;
      const billDateFormatted = String(bill_date).split('T')[0];
      const dueDateFormatted = String(due_date).split('T')[0];

      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        // Read live opening_balance inside the transaction (advance_amount stays strictly separate)
        db.get(
          `SELECT opening_balance FROM subscribers WHERE account_id = ?`,
          [account_id],
          (subReadErr, subscriber) => {
            if (subReadErr) {
              db.run("ROLLBACK");
              reject(subReadErr);
              return;
            }
            if (!subscriber) {
              db.run("ROLLBACK");
              reject(new Error('Subscriber not found'));
              return;
            }

            const prevBalance = roundCurrency(subscriber.opening_balance || 0);
            const creditApplied =
              prevBalance < 0
                ? roundCurrency(Math.min(subAmt, Math.abs(prevBalance)))
                : 0;
            const paidAmount = creditApplied;
            const finalAmount = roundCurrency(subAmt - creditApplied);
            const billStatus =
              creditApplied >= subAmt - 0.005
                ? 'paid'
                : creditApplied > 0
                ? 'partial'
                : 'pending';

            db.run(
              `INSERT INTO bills (
                account_id, subscription_amount, bill_date, due_date, 
                previous_balance, credit_applied, total_due, paid_amount, final_amount, status,
                billing_period_start, billing_period_end
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                account_id,
                subAmt,
                billDateFormatted,
                dueDateFormatted,
                prevBalance,
                creditApplied,
                subAmt,
                paidAmount,
                finalAmount,
                billStatus,
                billDateFormatted,
                dueDateFormatted,
              ],
              function(err) {
                if (err) {
                  db.run("ROLLBACK");
                  reject(err);
                  return;
                }
                const billId = this.lastID;

                db.run(
                  `UPDATE subscribers 
                   SET opening_balance = ROUND(opening_balance + ?, 2), 
                       last_bill_date = ? 
                   WHERE account_id = ?`,
                  [subAmt, billDateFormatted, account_id],
                  function(updateErr) {
                    if (updateErr) {
                      db.run("ROLLBACK");
                      console.error('Error updating subscriber balance and last_bill_date:', updateErr);
                      reject(updateErr);
                      return;
                    }
                    const changes = this.changes;
                    db.run("COMMIT", (commitErr) => {
                      if (commitErr) {
                        db.run("ROLLBACK");
                        reject(commitErr);
                      } else {
                        resolve({
                          bill_id: billId,
                          account_id: account_id,
                          subscription_amount: subAmt,
                          total_due: subAmt,
                          credit_applied: creditApplied,
                          paid_amount: paidAmount,
                          final_amount: finalAmount,
                          bill_date: billDateFormatted,
                          due_date: dueDateFormatted,
                          status: billStatus,
                          previous_balance: prevBalance,
                          new_balance: roundCurrency(prevBalance + subAmt),
                          changes,
                          subscriberUpdated: true,
                        });
                      }
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }

  // Generate bills in bulk inside a single atomic transaction
  // Keeps advance_amount strictly separate and avoids double-counting opening_balance
  generateBulkBills(options = {}) {
    return new Promise((resolve, reject) => {
      const {
        account_ids = [],
        bill_date,
        due_date,
        skip_already_billed_month = true,
      } = options;

      const uniqueIds = Array.from(
        new Set(
          (account_ids || [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        )
      );

      if (uniqueIds.length === 0) {
        reject(new Error('No subscribers selected for bulk billing'));
        return;
      }

      const now = new Date();
      const billDateFormatted = bill_date
        ? String(bill_date).split('T')[0]
        : formatLocalDate(now);
      const dueDateObj = parseLocalDate(billDateFormatted) || now;
      const defaultDue = new Date(
        dueDateObj.getFullYear(),
        dueDateObj.getMonth(),
        dueDateObj.getDate() + 30
      );
      const dueDateFormatted = due_date
        ? String(due_date).split('T')[0]
        : formatLocalDate(defaultDue);
      const billMonthPrefix = billDateFormatted.slice(0, 7); // YYYY-MM

      const db = this.db;
      const placeholders = uniqueIds.map(() => '?').join(',');

      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // 1. Fetch all selected subscribers in one query
        db.all(
          `SELECT account_id, subscriber_name, street_id, connection_id,
                  subscription_amount, opening_balance, account_state, connection_state,
                  COALESCE(billing_type, 'postpaid') as billing_type
           FROM subscribers
           WHERE account_id IN (${placeholders})`,
          uniqueIds,
          (subErr, subscribers) => {
            if (subErr) {
              db.run('ROLLBACK');
              reject(subErr);
              return;
            }

            // 2. Find subscribers already billed in this YYYY-MM month (non-cancelled)
            const checkExistingQuery = skip_already_billed_month
              ? `SELECT DISTINCT account_id FROM bills
                 WHERE account_id IN (${placeholders})
                   AND is_cancelled = 0
                   AND substr(bill_date, 1, 7) = ?`
              : `SELECT account_id FROM bills WHERE 1 = 0`;
            const checkParams = skip_already_billed_month
              ? [...uniqueIds, billMonthPrefix]
              : [];

            db.all(checkExistingQuery, checkParams, (existErr, existingRows) => {
              if (existErr) {
                db.run('ROLLBACK');
                reject(existErr);
                return;
              }

              const alreadyBilledSet = new Set(
                (existingRows || []).map((r) => r.account_id)
              );

              let generatedCount = 0;
              let skippedCount = 0;
              let skippedAlreadyBilled = 0;
              let skippedZeroPlan = 0;
              let autoPaidCount = 0;
              let totalBilledAmount = 0;
              let totalCreditApplied = 0;

              const insertBillStmt = db.prepare(
                `INSERT INTO bills (
                  account_id, subscription_amount, bill_date, due_date,
                  previous_balance, credit_applied, total_due, paid_amount, final_amount,
                  status, billing_period_start, billing_period_end
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              );

              const updateSubStmt = db.prepare(
                `UPDATE subscribers
                 SET opening_balance = ROUND(opening_balance + ?, 2),
                     last_bill_date = ?
                 WHERE account_id = ?`
              );

              try {
                for (const sub of subscribers) {
                  if (alreadyBilledSet.has(sub.account_id)) {
                    skippedCount++;
                    skippedAlreadyBilled++;
                    continue;
                  }

                  const subAmt = roundCurrency(
                    Math.max(0, Number(sub.subscription_amount || 0))
                  );
                  if (subAmt <= 0) {
                    skippedCount++;
                    skippedZeroPlan++;
                    continue;
                  }

                  const prevBal = roundCurrency(sub.opening_balance || 0);
                  const creditApplied =
                    prevBal < 0
                      ? roundCurrency(Math.min(subAmt, Math.abs(prevBal)))
                      : 0;
                  const paidAmount = creditApplied;
                  const finalAmount = roundCurrency(subAmt - creditApplied);
                  const billStatus =
                    creditApplied >= subAmt - 0.005
                      ? 'paid'
                      : creditApplied > 0
                      ? 'partial'
                      : 'pending';

                  // Prepaid subscribers pay upfront (due_date = bill_date); postpaid uses batch due_date
                  const rowDueDate =
                    sub.billing_type === 'prepaid'
                      ? billDateFormatted
                      : dueDateFormatted;

                  insertBillStmt.run([
                    sub.account_id,
                    subAmt,
                    billDateFormatted,
                    rowDueDate,
                    prevBal,
                    creditApplied,
                    subAmt,
                    paidAmount,
                    finalAmount,
                    billStatus,
                    billDateFormatted,
                    rowDueDate,
                  ]);

                  updateSubStmt.run([subAmt, billDateFormatted, sub.account_id]);

                  generatedCount++;
                  totalBilledAmount = roundCurrency(totalBilledAmount + subAmt);
                  totalCreditApplied = roundCurrency(
                    totalCreditApplied + creditApplied
                  );
                  if (billStatus === 'paid') {
                    autoPaidCount++;
                  }
                }
              } catch (loopErr) {
                insertBillStmt.finalize();
                updateSubStmt.finalize();
                db.run('ROLLBACK');
                reject(loopErr);
                return;
              }

              insertBillStmt.finalize((insFinErr) => {
                if (insFinErr) {
                  updateSubStmt.finalize();
                  db.run('ROLLBACK');
                  reject(insFinErr);
                  return;
                }

                updateSubStmt.finalize((updFinErr) => {
                  if (updFinErr) {
                    db.run('ROLLBACK');
                    reject(updFinErr);
                    return;
                  }

                  db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                      db.run('ROLLBACK');
                      reject(commitErr);
                    } else {
                      resolve({
                        success: true,
                        data: {
                          generatedCount,
                          skippedCount,
                          skippedAlreadyBilled,
                          skippedZeroPlan,
                          autoPaidCount,
                          totalBilledAmount,
                          totalCreditApplied,
                          billDate: billDateFormatted,
                          dueDate: dueDateFormatted,
                        },
                      });
                    }
                  });
                });
              });
            });
          }
        );
      });
    });
  }

  // Update existing bill (derives status from paid_amount vs total_due and syncs balance)
  updateBill(billId, billData) {
    return new Promise((resolve, reject) => {
      const {
        subscription_amount,
        bill_date,
        due_date,
        previous_balance = 0,
        credit_applied = 0,
        amount_due,
      } = billData;

      const newTotalDue = roundCurrency(
        Math.max(0, Number(amount_due ?? subscription_amount ?? 0))
      );
      const newSubAmt = roundCurrency(
        Math.max(0, Number(subscription_amount ?? newTotalDue))
      );
      const newCredit = roundCurrency(Math.max(0, Number(credit_applied || 0)));
      const db = this.db;

      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        db.get(
          `SELECT account_id, total_due as old_total_due, COALESCE(paid_amount, 0) as paid_amount
           FROM bills WHERE bill_id = ? AND is_cancelled = 0`,
          [billId],
          (err, currentBill) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }

            if (!currentBill) {
              db.run("ROLLBACK");
              reject(new Error("Bill not found"));
              return;
            }

            const amountDifference = roundCurrency(
              newTotalDue - (currentBill.old_total_due || 0)
            );
            const paidAmt = roundCurrency(currentBill.paid_amount || 0);
            const finalAmount = roundCurrency(Math.max(0, newTotalDue - newCredit));
            const derivedStatus =
              paidAmt >= newTotalDue - 0.005
                ? "paid"
                : paidAmt > 0
                ? "partial"
                : "pending";

            db.run(
              `UPDATE bills SET 
                subscription_amount = ?, bill_date = ?, due_date = ?, 
                previous_balance = ?, credit_applied = ?, total_due = ?, 
                final_amount = ?, status = ?
              WHERE bill_id = ?`,
              [
                newSubAmt,
                bill_date,
                due_date,
                roundCurrency(previous_balance),
                newCredit,
                newTotalDue,
                finalAmount,
                derivedStatus,
                billId,
              ],
              (updErr) => {
                if (updErr) {
                  db.run("ROLLBACK");
                  reject(updErr);
                  return;
                }

                db.run(
                  `UPDATE subscribers 
                   SET opening_balance = ROUND(opening_balance + ?, 2) 
                   WHERE account_id = ?`,
                  [amountDifference, currentBill.account_id],
                  (balErr) => {
                    if (balErr) {
                      db.run("ROLLBACK");
                      reject(balErr);
                      return;
                    }

                    db.run("COMMIT", (commitErr) => {
                      if (commitErr) {
                        db.run("ROLLBACK");
                        reject(commitErr);
                      } else {
                        resolve({
                          changes: 1,
                          bill_id: billId,
                          amount_difference: amountDifference,
                          status: derivedStatus,
                        });
                      }
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }

  // Delete bill atomically: remove linked bill_payments, revert balance, and restore last_bill_date
  deleteBill(billId) {
    return new Promise((resolve, reject) => {
      const db = this.db;
      db.serialize(() => {
        db.run("BEGIN TRANSACTION");
        db.get(
          `SELECT account_id, total_due, subscription_amount, is_cancelled FROM bills WHERE bill_id = ?`,
          [billId],
          (err, bill) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }
            if (!bill) {
              db.run("ROLLBACK");
              reject(new Error("Bill not found"));
              return;
            }

            // Delete any bill_payments links first to satisfy foreign key constraints
            db.run(
              `DELETE FROM bill_payments WHERE bill_id = ?`,
              [billId],
              (bpErr) => {
                if (bpErr) {
                  db.run("ROLLBACK");
                  reject(bpErr);
                  return;
                }

                db.run(
                  `DELETE FROM bills WHERE bill_id = ?`,
                  [billId],
                  (delErr) => {
                    if (delErr) {
                      db.run("ROLLBACK");
                      reject(delErr);
                      return;
                    }

                    // Only reverse opening_balance if bill wasn't already cancelled
                    const balanceAdjustment = bill.is_cancelled
                      ? 0
                      : roundCurrency(bill.subscription_amount ?? bill.total_due ?? 0);

                    db.run(
                      `UPDATE subscribers
                       SET opening_balance = ROUND(opening_balance - ?, 2),
                           last_bill_date = (
                             SELECT MAX(bill_date) FROM bills
                             WHERE account_id = ? AND is_cancelled = 0
                           )
                       WHERE account_id = ?`,
                      [balanceAdjustment, bill.account_id, bill.account_id],
                      (subErr) => {
                        if (subErr) {
                          db.run("ROLLBACK");
                          reject(subErr);
                          return;
                        }

                        db.run("COMMIT", (commitErr) => {
                          if (commitErr) {
                            db.run("ROLLBACK");
                            reject(commitErr);
                          } else {
                            resolve({ changes: 1, balanceAdjusted: balanceAdjustment });
                          }
                        });
                      }
                    );
                  }
                );
              }
            );
          }
        );
      });
    });
  }

  // Cancel bill (soft delete) - reverses cycle charge cleanly and restores last_bill_date
  cancelBill(billId, reason = null) {
    return new Promise((resolve, reject) => {
      const cancelledAt = new Date().toISOString();
      const db = this.db;

      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        db.get(
          `SELECT account_id, subscription_amount, total_due, final_amount, status 
           FROM bills WHERE bill_id = ? AND is_cancelled = 0`,
          [billId],
          (err, bill) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }

            if (!bill) {
              db.run("ROLLBACK");
              reject(new Error("Bill not found or already cancelled"));
              return;
            }

            db.run(
              `UPDATE bills SET 
                 is_cancelled = 1, 
                 cancelled_at = ?, 
                 status = 'cancelled'
               WHERE bill_id = ?`,
              [cancelledAt, billId],
              (updateErr) => {
                if (updateErr) {
                  db.run("ROLLBACK");
                  reject(updateErr);
                  return;
                }

                // Use nullish coalescing (never falsy ||) and reverse only this cycle's charge
                const balanceAdjustment = roundCurrency(
                  bill.subscription_amount ?? bill.total_due ?? 0
                );

                db.run(
                  `UPDATE subscribers
                   SET opening_balance = ROUND(opening_balance - ?, 2),
                       last_bill_date = (
                         SELECT MAX(bill_date) FROM bills
                         WHERE account_id = ? AND is_cancelled = 0
                       )
                   WHERE account_id = ?`,
                  [balanceAdjustment, bill.account_id, bill.account_id],
                  (balanceErr) => {
                    if (balanceErr) {
                      db.run("ROLLBACK");
                      reject(balanceErr);
                      return;
                    }
                    db.run("COMMIT", (commitErr) => {
                      if (commitErr) {
                        db.run("ROLLBACK");
                        reject(commitErr);
                      } else {
                        resolve({
                          success: true,
                          billId,
                          cancelledAt,
                          balanceAdjusted: balanceAdjustment,
                          changes: 1,
                        });
                      }
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }

  // Get a specific bill by ID (including cancelled bills for admin purposes)
  getBillById(billId, includeCancelled = false) {
    return new Promise((resolve, reject) => {
      const whereClause = includeCancelled ? 
        `WHERE bill_id = ?` : 
        `WHERE bill_id = ? AND is_cancelled = 0`;
        
      this.db.get(
        `SELECT 
          b.*,
          s.subscriber_name,
          (s.street_id || '-' || s.connection_id) as subscriber_code
         FROM bills b 
         LEFT JOIN subscribers s ON b.account_id = s.account_id 
         ${whereClause}`,
        [billId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  // Get all payments for an account
  getPayments(accountId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM payments WHERE account_id = ? ORDER BY payment_date DESC`,
        [accountId],
        (err, rows) => {
          if (err) {
            console.error(`Database: Error getting payments for account ${accountId}:`, err);
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  }

  // Update payment atomically: revert old bill allocations, re-allocate new amount, sync credit & balance
  updatePayment(paymentId, paymentData) {
    return new Promise((resolve, reject) => {
      const parsedAmount = roundCurrency(paymentData.amount);
      const { payment_date, payment_method, notes } = paymentData;

      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        reject(new Error("Payment amount must be a positive number"));
        return;
      }

      const db = this.db;
      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        db.get(
          `SELECT account_id, amount as old_amount FROM payments WHERE payment_id = ?`,
          [paymentId],
          (err, currentPayment) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }
            if (!currentPayment) {
              db.run("ROLLBACK");
              reject(new Error("Payment not found"));
              return;
            }

            const accountId = currentPayment.account_id;
            const amountDifference = roundCurrency(
              parsedAmount - (currentPayment.old_amount || 0)
            );

            // Step 1: Fetch old bill_payments for this payment so we can revert them cleanly
            db.all(
              `SELECT bill_id, amount_paid FROM bill_payments WHERE payment_id = ?`,
              [paymentId],
              (bpErr, oldLinks) => {
                if (bpErr) {
                  db.run("ROLLBACK");
                  reject(bpErr);
                  return;
                }

                const revertOldLinks = (idx) => {
                  if (idx >= oldLinks.length) {
                    // Step 2: Delete old bill_payments
                    db.run(
                      `DELETE FROM bill_payments WHERE payment_id = ?`,
                      [paymentId],
                      (delErr) => {
                        if (delErr) {
                          db.run("ROLLBACK");
                          reject(delErr);
                          return;
                        }

                        // Step 3: Fetch open non-cancelled bills for this account in chronological order
                        db.all(
                          `SELECT bill_id, total_due, COALESCE(paid_amount, 0) as paid_amount
                           FROM bills
                           WHERE account_id = ? AND is_cancelled = 0 AND COALESCE(paid_amount, 0) < total_due - 0.005
                           ORDER BY bill_date ASC, bill_id ASC`,
                          [accountId],
                          (billsErr, openBills) => {
                            if (billsErr) {
                              db.run("ROLLBACK");
                              reject(billsErr);
                              return;
                            }

                            let remaining = parsedAmount;
                            const allocateBill = (bIdx) => {
                              if (bIdx >= openBills.length || remaining <= 0.005) {
                                const remainingCredit = roundCurrency(Math.max(0, remaining));
                                db.run(
                                  `UPDATE payments
                                   SET amount = ?, payment_date = ?, payment_method = ?, notes = ?, remaining_credit = ?
                                   WHERE payment_id = ?`,
                                  [parsedAmount, payment_date, payment_method, notes, remainingCredit, paymentId],
                                  (payUpdErr) => {
                                    if (payUpdErr) {
                                      db.run("ROLLBACK");
                                      reject(payUpdErr);
                                      return;
                                    }

                                    db.run(
                                      `UPDATE subscribers
                                       SET opening_balance = ROUND(opening_balance - ?, 2)
                                       WHERE account_id = ?`,
                                      [amountDifference, accountId],
                                      (balErr) => {
                                        if (balErr) {
                                          db.run("ROLLBACK");
                                          reject(balErr);
                                          return;
                                        }

                                        db.run("COMMIT", (commitErr) => {
                                          if (commitErr) {
                                            db.run("ROLLBACK");
                                            reject(commitErr);
                                          } else {
                                            resolve({
                                              changes: 1,
                                              payment_id: paymentId,
                                              amount_difference: amountDifference,
                                              remaining_credit: remainingCredit,
                                            });
                                          }
                                        });
                                      }
                                    );
                                  }
                                );
                                return;
                              }

                              const b = openBills[bIdx];
                              const due = roundCurrency(Math.max(0, (b.total_due || 0) - (b.paid_amount || 0)));
                              const alloc = roundCurrency(Math.min(remaining, due));
                              if (alloc <= 0) {
                                allocateBill(bIdx + 1);
                                return;
                              }

                              db.run(
                                `INSERT INTO bill_payments (payment_id, bill_id, amount_paid) VALUES (?, ?, ?)`,
                                [paymentId, b.bill_id, alloc],
                                (insErr) => {
                                  if (insErr) {
                                    db.run("ROLLBACK");
                                    reject(insErr);
                                    return;
                                  }
                                  const newPaid = roundCurrency((b.paid_amount || 0) + alloc);
                                  const newStatus =
                                    newPaid >= (b.total_due || 0) - 0.005
                                      ? "paid"
                                      : newPaid > 0
                                      ? "partial"
                                      : "pending";
                                  db.run(
                                    `UPDATE bills SET paid_amount = ?, status = ? WHERE bill_id = ?`,
                                    [newPaid, newStatus, b.bill_id],
                                    (bUpdErr) => {
                                      if (bUpdErr) {
                                        db.run("ROLLBACK");
                                        reject(bUpdErr);
                                        return;
                                      }
                                      remaining = roundCurrency(remaining - alloc);
                                      allocateBill(bIdx + 1);
                                    }
                                  );
                                }
                              );
                            };

                            allocateBill(0);
                          }
                        );
                      }
                    );
                    return;
                  }

                  const link = oldLinks[idx];
                  db.run(
                    `UPDATE bills
                     SET paid_amount = ROUND(MAX(0, COALESCE(paid_amount, 0) - ?), 2),
                         status = CASE
                           WHEN MAX(0, COALESCE(paid_amount, 0) - ?) >= total_due - 0.005 THEN 'paid'
                           WHEN MAX(0, COALESCE(paid_amount, 0) - ?) > 0 THEN 'partial'
                           ELSE 'pending'
                         END
                     WHERE bill_id = ? AND is_cancelled = 0`,
                    [link.amount_paid, link.amount_paid, link.amount_paid, link.bill_id],
                    (revErr) => {
                      if (revErr) {
                        db.run("ROLLBACK");
                        reject(revErr);
                        return;
                      }
                      revertOldLinks(idx + 1);
                    }
                  );
                };

                revertOldLinks(0);
              }
            );
          }
        );
      });
    });
  }

  // Delete payment and revert linked bill paid_amount/status + subscriber balance atomically
  deletePayment(paymentId) {
    return new Promise((resolve, reject) => {
      const db = this.db;

      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        db.get(
          `SELECT account_id, amount FROM payments WHERE payment_id = ?`,
          [paymentId],
          (err, payment) => {
            if (err) {
              db.run("ROLLBACK");
              reject(err);
              return;
            }

            if (!payment) {
              db.run("ROLLBACK");
              reject(new Error("Payment not found"));
              return;
            }

            // Fetch linked bill_payments so we can accurately revert bills.paid_amount & status
            db.all(
              `SELECT bill_id, amount_paid FROM bill_payments WHERE payment_id = ?`,
              [paymentId],
              (bpErr, billLinks) => {
                if (bpErr) {
                  db.run("ROLLBACK");
                  reject(bpErr);
                  return;
                }

                const revertBills = (idx) => {
                  if (idx >= billLinks.length) {
                    db.run(
                      `DELETE FROM bill_payments WHERE payment_id = ?`,
                      [paymentId],
                      (delBpErr) => {
                        if (delBpErr) {
                          db.run("ROLLBACK");
                          reject(delBpErr);
                          return;
                        }

                        db.run(
                          `DELETE FROM payments WHERE payment_id = ?`,
                          [paymentId],
                          (delPayErr) => {
                            if (delPayErr) {
                              db.run("ROLLBACK");
                              reject(delPayErr);
                              return;
                            }

                            db.run(
                              `UPDATE subscribers 
                               SET opening_balance = opening_balance + ? 
                               WHERE account_id = ?`,
                              [payment.amount, payment.account_id],
                              (balErr) => {
                                if (balErr) {
                                  db.run("ROLLBACK");
                                  reject(balErr);
                                  return;
                                }

                                db.run("COMMIT", (commitErr) => {
                                  if (commitErr) {
                                    db.run("ROLLBACK");
                                    reject(commitErr);
                                  } else {
                                    resolve({
                                      changes: 1,
                                      deleted_amount: payment.amount,
                                    });
                                  }
                                });
                              }
                            );
                          }
                        );
                      }
                    );
                    return;
                  }

                  const link = billLinks[idx];
                  db.run(
                    `UPDATE bills
                     SET paid_amount = ROUND(MAX(0, COALESCE(paid_amount, 0) - ?), 2),
                         status = CASE
                           WHEN MAX(0, COALESCE(paid_amount, 0) - ?) >= total_due - 0.005 THEN 'paid'
                           WHEN MAX(0, COALESCE(paid_amount, 0) - ?) > 0 THEN 'partial'
                           ELSE 'pending'
                         END
                     WHERE bill_id = ? AND is_cancelled = 0`,
                    [link.amount_paid, link.amount_paid, link.amount_paid, link.bill_id],
                    (revErr) => {
                      if (revErr) {
                        db.run("ROLLBACK");
                        reject(revErr);
                        return;
                      }
                      revertBills(idx + 1);
                    }
                  );
                };

                revertBills(0);
              }
            );
          }
        );
      });
    });
  }

  // Update service status
  updateServiceStatus(accountId, status, suspensionDate = null, gracePeriodEnd = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE subscribers SET service_status = ?, suspension_date = ?, grace_period_end = ? 
         WHERE account_id = ?`,
        [status, suspensionDate, gracePeriodEnd, accountId],
        function(err) {
          if (err) reject(err);
          else resolve({ success: true, changes: this.changes });
        }
      );
    });
  }

  // Check and update service statuses for all subscribers (prepaid: 0-day grace, postpaid: 30d + 7d grace)
  updateAllServiceStatuses() {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT account_id, opening_balance, last_bill_date, created_on, billing_cycle_days,
                service_status, COALESCE(billing_type, 'postpaid') as billing_type
         FROM subscribers WHERE account_state = 1`,
        [],
        (err, subscribers) => {
          if (err) {
            reject(err);
            return;
          }

          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const todayStr = formatLocalDate(today);
          const updates = [];

          subscribers.forEach(subscriber => {
            const refDateStr = subscriber.last_bill_date || subscriber.created_on;
            const refDate = parseLocalDate(refDateStr);
            const billingCycleDays = subscriber.billing_cycle_days || 30;
            const isPrepaid = subscriber.billing_type === 'prepaid';

            let newStatus = 'active';
            let suspensionDate = null;
            let gracePeriodEnd = null;

            if ((subscriber.opening_balance || 0) > 0 && refDate) { // Owes money
              if (isPrepaid) {
                // Prepaid: pay upfront, 0-day grace period -> flag suspended immediately when unpaid
                newStatus = 'suspended';
                suspensionDate = todayStr;
              } else {
                const daysSinceRef = Math.round((today - refDate) / (1000 * 60 * 60 * 24));
                const overdueDays = daysSinceRef - billingCycleDays;

                if (overdueDays >= 7) { // 7 days past due = suspended
                  newStatus = 'suspended';
                  suspensionDate = todayStr;
                } else if (overdueDays >= 0) { // Just past due = grace period
                  newStatus = 'grace_period';
                  const graceEnd = new Date(refDate);
                  graceEnd.setDate(graceEnd.getDate() + billingCycleDays + 7);
                  gracePeriodEnd = formatLocalDate(graceEnd);
                }
              }
            }

            if (newStatus !== subscriber.service_status) {
              updates.push({
                account_id: subscriber.account_id,
                status: newStatus,
                suspensionDate,
                gracePeriodEnd
              });
            }
          });

          if (updates.length === 0) {
            resolve({ success: true, updatedAccounts: 0 });
            return;
          }

          // Batch all status updates inside a single transaction (1 fsync instead of N)
          const db = this.db;
          db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            const stmt = db.prepare(
              `UPDATE subscribers SET service_status = ?, suspension_date = ?, grace_period_end = ? WHERE account_id = ?`
            );
            for (const u of updates) {
              stmt.run([u.status, u.suspensionDate, u.gracePeriodEnd, u.account_id]);
            }
            stmt.finalize((finalizeErr) => {
              if (finalizeErr) {
                db.run("ROLLBACK");
                reject(finalizeErr);
                return;
              }
              db.run("COMMIT", (commitErr) => {
                if (commitErr) {
                  db.run("ROLLBACK");
                  reject(commitErr);
                } else {
                  resolve({ success: true, updatedAccounts: updates.length });
                }
              });
            });
          });
        }
      );
    });
  }

  // --- CONNECTION ACTIVITY TRACKING METHODS ---

  // Log connection activity (activate/deactivate)
  logConnectionActivity(accountId, activityType, previousState, newState, reason = null, performedBy = null, notes = null) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO connection_activity 
        (account_id, activity_type, previous_state, new_state, reason, performed_by, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [accountId, activityType, previousState, newState, reason, performedBy, notes],
        function(err) {
          if (err) {
            console.error("Error logging connection activity:", err);
            reject(err);
          } else {
            console.log(`Connection activity logged: ${activityType} for account ${accountId}`);
            resolve({ activityId: this.lastID, changes: this.changes });
          }
        }
      );
    });
  }

  // Get connection activity for a specific subscriber
  getConnectionActivity(accountId, limit = 50) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT ca.*, s.subscriber_name, s.street_id, s.connection_id
         FROM connection_activity ca
         JOIN subscribers s ON ca.account_id = s.account_id
         WHERE ca.account_id = ?
         ORDER BY ca.activity_date DESC
         LIMIT ?`,
        [accountId, limit],
        (err, rows) => {
          if (err) {
            console.error("Error getting connection activity:", err);
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  }

  // Get all connection activities within date range
  getConnectionActivityByDate(startDate, endDate = null, activityType = null, limit = 1000) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT ca.*, s.subscriber_name, s.street_id, s.connection_id, s.area, s.street
        FROM connection_activity ca
        JOIN subscribers s ON ca.account_id = s.account_id
        WHERE DATE(ca.activity_date) >= DATE(?)
      `;
      let params = [startDate];

      if (endDate) {
        query += ` AND DATE(ca.activity_date) <= DATE(?)`;
        params.push(endDate);
      }

      if (activityType) {
        query += ` AND ca.activity_type = ?`;
        params.push(activityType);
      }

      query += ` ORDER BY ca.activity_date DESC LIMIT ?`;
      params.push(limit);

      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error("Error getting connection activities by date:", err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get connection activity summary/statistics
  getConnectionActivitySummary(startDate, endDate = null) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          activity_type,
          COUNT(*) as count,
          DATE(activity_date) as activity_date
        FROM connection_activity
        WHERE DATE(activity_date) >= DATE(?)
      `;
      let params = [startDate];

      if (endDate) {
        query += ` AND DATE(activity_date) <= DATE(?)`;
        params.push(endDate);
      }

      query += ` GROUP BY activity_type, DATE(activity_date) ORDER BY activity_date DESC`;

      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error("Error getting connection activity summary:", err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Enhanced updateConnectionState with activity logging
  updateConnectionStateWithLogging(accountId, connectionState, reason = null, performedBy = null, notes = null) {
    return new Promise((resolve, reject) => {
      // First get current state
      this.db.get(
        "SELECT connection_state FROM subscribers WHERE account_id = ?",
        [accountId],
        (err, row) => {
          if (err) {
            console.error("Error getting current connection state:", err);
            reject(err);
            return;
          }

          const previousState = row ? row.connection_state : null;
          const activityType = connectionState === 1 ? 'activate' : 'deactivate';

          // Only proceed if state is actually changing
          if (previousState === connectionState) {
            resolve({ changes: 0, message: "No state change required" });
            return;
          }

          // Update connection state and log activity atomically
          const db = this.db;
          db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.run(
              "UPDATE subscribers SET connection_state = ? WHERE account_id = ?",
              [connectionState, accountId],
              (updateErr) => {
                if (updateErr) {
                  db.run("ROLLBACK");
                  console.error("Error updating connection state:", updateErr);
                  reject(updateErr);
                  return;
                }

                db.run(
                  `INSERT INTO connection_activity 
                   (account_id, activity_type, previous_state, new_state, reason, performed_by, notes, activity_date) 
                   VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                  [accountId, activityType, previousState, connectionState, reason, performedBy, notes],
                  function(logErr) {
                    if (logErr) {
                      db.run("ROLLBACK");
                      console.error("Error logging connection activity:", logErr);
                      reject(logErr);
                      return;
                    }
                    const activityId = this.lastID;
                    db.run("COMMIT", (commitErr) => {
                      if (commitErr) {
                        db.run("ROLLBACK");
                        reject(commitErr);
                      } else {
                        resolve({
                          changes: 1,
                          activityId,
                          activityType,
                          previousState,
                          newState: connectionState,
                        });
                      }
                    });
                  }
                );
              }
            );
          });
        }
      );
    });
  }

  // Get bills by date range for reporting (uses localtime & float-safe comparisons)
  getBillsByDateRange(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          b.*,
          s.subscriber_name,
          s.area,
          s.street,
          (s.street_id || '-' || s.connection_id) as subscriber_code,
          ROUND(MAX(0, b.total_due - COALESCE(b.paid_amount, 0)), 2) as amount_due,
          CASE 
            WHEN COALESCE(b.paid_amount, 0) >= b.total_due - 0.005 THEN 'Paid'
            WHEN date(b.due_date) < date('now', 'localtime') THEN 'Overdue'
            ELSE 'Pending'
          END as bill_status
        FROM bills b 
        LEFT JOIN subscribers s ON b.account_id = s.account_id 
        WHERE b.is_cancelled = 0 
          AND b.bill_date >= ? 
          AND b.bill_date <= ?
      `;
      
      const params = [startDate, endDate];
      
      if (filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      
      if (filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      
      if (filters.status && filters.status !== 'all') {
        if (filters.status === 'paid') {
          query += ` AND COALESCE(b.paid_amount, 0) >= b.total_due - 0.005`;
        } else if (filters.status === 'overdue') {
          query += ` AND date(b.due_date) < date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005`;
        } else if (filters.status === 'pending') {
          query += ` AND date(b.due_date) >= date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005`;
        }
      }
      
      if (filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }
      
      query += ` ORDER BY b.bill_date DESC, b.bill_id DESC`;
      
      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Database error in getBillsByDateRange:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get billing summary for date range (respects active filters & localtime)
  getBillingSummary(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          COUNT(*) as total_bills,
          COALESCE(ROUND(SUM(b.total_due), 2), 0) as total_amount,
          COALESCE(ROUND(SUM(COALESCE(b.paid_amount, 0)), 2), 0) as paid_amount,
          COALESCE(ROUND(SUM(MAX(0, b.total_due - COALESCE(b.paid_amount, 0))), 2), 0) as outstanding_amount,
          COALESCE(SUM(CASE WHEN COALESCE(b.paid_amount, 0) >= b.total_due - 0.005 THEN 1 ELSE 0 END), 0) as paid_bills,
          COALESCE(SUM(CASE WHEN date(b.due_date) < date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005 THEN 1 ELSE 0 END), 0) as overdue_bills,
          COALESCE(SUM(CASE WHEN date(b.due_date) >= date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005 THEN 1 ELSE 0 END), 0) as pending_bills
        FROM bills b 
        LEFT JOIN subscribers s ON b.account_id = s.account_id
        WHERE b.is_cancelled = 0 
          AND b.bill_date >= ? 
          AND b.bill_date <= ?
      `;
      const params = [startDate, endDate];

      if (filters && filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      if (filters && filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      if (filters && filters.status && filters.status !== 'all') {
        if (filters.status === 'paid') {
          query += ` AND COALESCE(b.paid_amount, 0) >= b.total_due - 0.005`;
        } else if (filters.status === 'overdue') {
          query += ` AND date(b.due_date) < date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005`;
        } else if (filters.status === 'pending') {
          query += ` AND date(b.due_date) >= date('now', 'localtime') AND COALESCE(b.paid_amount, 0) < b.total_due - 0.005`;
        }
      }
      if (filters && filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }

      this.db.get(query, params, (err, row) => {
        if (err) {
          console.error('Database error in getBillingSummary:', err);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // --- PAYMENT REPORT DATABASE METHODS ---

  // Get payments by date range for reporting
  getPaymentsByDateRange(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          p.*,
          s.subscriber_name,
          s.area,
          s.street,
          (s.street_id || '-' || s.connection_id) as subscriber_code
        FROM payments p 
        LEFT JOIN subscribers s ON p.account_id = s.account_id 
        WHERE p.payment_date >= ? 
          AND p.payment_date <= ?
      `;
      
      const params = [startDate, endDate];
      
      // Apply additional filters
      if (filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      
      if (filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      
      if (filters.payment_method && filters.payment_method !== 'all') {
        query += ` AND p.payment_method = ?`;
        params.push(filters.payment_method);
      }
      
      if (filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }
      
      query += ` ORDER BY p.payment_date DESC, p.payment_id DESC`;
      
      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Database error in getPaymentsByDateRange:', err);
          reject(err);
        } else {
          console.log(`Found ${rows.length} payments for date range ${startDate} to ${endDate}`);
          resolve(rows);
        }
      });
    });
  }

  // Get payments summary for date range (respects filters & includes all methods via other_amount)
  getPaymentsSummary(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          COUNT(*) as total_payments,
          COALESCE(ROUND(SUM(p.amount), 2), 0) as total_amount,
          COALESCE(ROUND(AVG(p.amount), 2), 0) as average_payment,
          COALESCE(SUM(CASE WHEN p.payment_method = 'cash' THEN 1 ELSE 0 END), 0) as cash_payments,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN p.amount ELSE 0 END), 2), 0) as cash_amount,
          COALESCE(SUM(CASE WHEN p.payment_method = 'upi' THEN 1 ELSE 0 END), 0) as upi_payments,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'upi' THEN p.amount ELSE 0 END), 2), 0) as upi_amount,
          COALESCE(SUM(CASE WHEN p.payment_method = 'online' THEN 1 ELSE 0 END), 0) as online_payments,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'online' THEN p.amount ELSE 0 END), 2), 0) as online_amount,
          COALESCE(SUM(CASE WHEN p.payment_method = 'cheque' THEN 1 ELSE 0 END), 0) as cheque_payments,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cheque' THEN p.amount ELSE 0 END), 2), 0) as cheque_amount,
          COALESCE(SUM(CASE WHEN p.payment_method NOT IN ('cash', 'upi', 'online', 'cheque') THEN 1 ELSE 0 END), 0) as other_payments,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method NOT IN ('cash', 'upi', 'online', 'cheque') THEN p.amount ELSE 0 END), 2), 0) as other_amount
        FROM payments p 
        LEFT JOIN subscribers s ON p.account_id = s.account_id
        WHERE p.payment_date >= ? 
          AND p.payment_date <= ?
      `;
      const params = [startDate, endDate];

      if (filters && filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      if (filters && filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      if (filters && filters.payment_method && filters.payment_method !== 'all') {
        query += ` AND p.payment_method = ?`;
        params.push(filters.payment_method);
      }
      if (filters && filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }

      this.db.get(query, params, (err, row) => {
        if (err) {
          console.error('Database error in getPaymentsSummary:', err);
          reject(err);
        } else {
          const result = {
            ...row,
            payment_methods: {
              cash: { count: row.cash_payments || 0, amount: row.cash_amount || 0 },
              upi: { count: row.upi_payments || 0, amount: row.upi_amount || 0 },
              online: { count: row.online_payments || 0, amount: row.online_amount || 0 },
              cheque: { count: row.cheque_payments || 0, amount: row.cheque_amount || 0 },
              other: { count: row.other_payments || 0, amount: row.other_amount || 0 }
            }
          };
          resolve(result);
        }
      });
    });
  }

  // Get daily payment collections (respects filters & includes other_amount so row sums equal total_amount)
  getDailyPaymentCollections(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          DATE(p.payment_date) as payment_date,
          COUNT(*) as total_payments,
          COALESCE(ROUND(SUM(p.amount), 2), 0) as total_amount,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN p.amount ELSE 0 END), 2), 0) as cash_amount,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'upi' THEN p.amount ELSE 0 END), 2), 0) as upi_amount,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'online' THEN p.amount ELSE 0 END), 2), 0) as online_amount,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cheque' THEN p.amount ELSE 0 END), 2), 0) as cheque_amount,
          COALESCE(ROUND(SUM(CASE WHEN p.payment_method NOT IN ('cash', 'upi', 'online', 'cheque') THEN p.amount ELSE 0 END), 2), 0) as other_amount
        FROM payments p 
        LEFT JOIN subscribers s ON p.account_id = s.account_id
        WHERE p.payment_date >= ? 
          AND p.payment_date <= ?
      `;
      const params = [startDate, endDate];

      if (filters && filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      if (filters && filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      if (filters && filters.payment_method && filters.payment_method !== 'all') {
        query += ` AND p.payment_method = ?`;
        params.push(filters.payment_method);
      }
      if (filters && filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }

      query += ` GROUP BY DATE(p.payment_date) ORDER BY DATE(p.payment_date) DESC`;

      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Database error in getDailyPaymentCollections:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get payment method statistics (respects filters, includes both count % and amount %)
  getPaymentMethodStats(startDate, endDate, filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `
        SELECT 
          p.payment_method,
          COUNT(*) as count,
          COALESCE(ROUND(SUM(p.amount), 2), 0) as total_amount
        FROM payments p 
        LEFT JOIN subscribers s ON p.account_id = s.account_id
        WHERE p.payment_date >= ? 
          AND p.payment_date <= ?
      `;
      const params = [startDate, endDate];

      if (filters && filters.area) {
        query += ` AND s.area = ?`;
        params.push(filters.area);
      }
      if (filters && filters.street) {
        query += ` AND s.street = ?`;
        params.push(filters.street);
      }
      if (filters && filters.payment_method && filters.payment_method !== 'all') {
        query += ` AND p.payment_method = ?`;
        params.push(filters.payment_method);
      }
      if (filters && filters.code) {
        query += ` AND (s.street_id || '-' || s.connection_id) LIKE ?`;
        params.push(`%${filters.code}%`);
      }

      query += ` GROUP BY p.payment_method ORDER BY total_amount DESC`;

      this.db.all(query, params, (err, rows) => {
        if (err) {
          console.error('Database error in getPaymentMethodStats:', err);
          reject(err);
        } else {
          const totalCount = rows.reduce((sum, r) => sum + (r.count || 0), 0);
          const totalAmount = rows.reduce((sum, r) => sum + (r.total_amount || 0), 0);
          const withPercentage = rows.map((r) => ({
            ...r,
            percentage: totalCount > 0 ? Math.round((r.count * 10000) / totalCount) / 100 : 0,
            amount_percentage: totalAmount > 0 ? Math.round((r.total_amount * 10000) / totalAmount) / 100 : 0,
          }));
          resolve(withPercentage);
        }
      });
    });
  }

  // --- SUBSCRIBER TIMELINE DATABASE METHODS ---

  // Get complete subscriber timeline by subscriber code
  getSubscriberTimeline(subscriberCode) {
    return new Promise((resolve, reject) => {
      // First, get subscriber details by code
      this.db.get(
        `SELECT *, (street_id || '-' || connection_id) as subscriber_code 
         FROM subscribers 
         WHERE (street_id || '-' || connection_id) = ?`,
        [subscriberCode],
        (err, subscriber) => {
          if (err) {
            console.error('Error getting subscriber:', err);
            reject(err);
            return;
          }

          if (!subscriber) {
            resolve({
              subscriber: null,
              timeline: [],
              summary: {
                total_events: 0,
                total_bills: 0,
                total_payments: 0,
                total_paid: 0,
                current_balance: 0,
                connection_changes: 0
              }
            });
            return;
          }

          // Build timeline from all relevant tables
          this.buildTimelineEvents(subscriber.account_id, subscriber, (timelineErr, timelineData) => {
            if (timelineErr) {
              reject(timelineErr);
            } else {
              resolve(timelineData);
            }
          });
        }
      );
    });
  }

  // Build complete timeline events for subscriber
  buildTimelineEvents(accountId, subscriber, callback) {
    const timeline = [];
    let completedQueries = 0;
    const totalQueries = 4; // Account creation, bills, payments, connection activities

    const checkComplete = () => {
      completedQueries++;
      if (completedQueries === totalQueries) {
        // Sort timeline by date
        timeline.sort((a, b) => new Date(a.date) - new Date(b.date));

        // Calculate summary statistics
        const summary = this.calculateTimelineSummary(timeline, subscriber);

        callback(null, {
          subscriber: subscriber,
          timeline: timeline,
          summary: summary
        });
      }
    };

    // Normalize SQLite/ISO date + optional timestamp into a valid local ISO datetime string
    const normalizeTimelineDate = (dateVal, timeSource = null, defaultTime = '12:00:00') => {
      if (!dateVal) return new Date().toISOString();
      const rawDate = String(dateVal).trim();
      const datePart = rawDate.split(/[T ]/)[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        const parsed = new Date(rawDate);
        return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
      }

      // Extract HH:MM:SS from dateVal itself if it already has a time, otherwise from timeSource
      const extractTime = (val) => {
        if (!val) return null;
        const parts = String(val).trim().split(/[T ]/);
        if (parts.length > 1 && /^\d{2}:\d{2}/.test(parts[1])) {
          return parts[1].replace(/Z$/i, '').split('.')[0];
        }
        return null;
      };

      const timePart = extractTime(rawDate) || extractTime(timeSource) || defaultTime;
      return `${datePart}T${timePart}`;
    };

    // 1. Account creation event (from subscriber creation date)
    timeline.push({
      type: 'account_created',
      date: normalizeTimelineDate(subscriber.created_on, null, '00:00:00'),
      title: 'Account Created',
      description: `Subscriber account created in system`,
      details: {
        subscriber_name: subscriber.subscriber_name,
        area: subscriber.area,
        street: subscriber.street,
        opening_balance: subscriber.opening_balance || 0,
        subscription_amount: subscriber.subscription_amount || 0,
        account_state: subscriber.account_state,
        connection_state: subscriber.connection_state
      }
    });
    checkComplete();

    // 2. Bills generated
    this.db.all(
      `SELECT *, 
        CASE 
          WHEN COALESCE(paid_amount, 0) >= total_due - 0.005 THEN 'paid'
          WHEN date(due_date) < date('now', 'localtime') THEN 'overdue'
          ELSE 'pending'
        END as status
       FROM bills 
       WHERE account_id = ? AND is_cancelled = 0 
       ORDER BY bill_date ASC`,
      [accountId],
      (err, bills) => {
        if (err) {
          console.error("Database error fetching timeline bills:", err);
        } else if (bills) {
          bills.forEach(bill => {
            timeline.push({
              type: 'bill_generated',
              date: normalizeTimelineDate(bill.bill_date, bill.created_at, '09:00:00'),
              title: 'Bill Generated',
              description: `Monthly bill generated for ₹${bill.total_due}`,
              details: {
                bill_id: bill.bill_id,
                amount: bill.total_due,
                due_date: bill.due_date,
                status: bill.status,
                paid_amount: bill.paid_amount,
                billing_period_start: bill.billing_period_start,
                billing_period_end: bill.billing_period_end
              }
            });
          });
        }
        checkComplete();
      }
    );

    // 3. Payments received
    this.db.all(
      `SELECT * FROM payments 
       WHERE account_id = ? 
       ORDER BY payment_date ASC`,
      [accountId],
      (err, payments) => {
        if (err) {
          console.error("Database error fetching timeline payments:", err);
        } else if (payments) {
          payments.forEach(payment => {
            timeline.push({
              type: 'payment_received',
              date: normalizeTimelineDate(payment.payment_date, payment.created_at, '12:00:00'),
              title: 'Payment Received',
              description: `Payment of ₹${payment.amount} received via ${payment.payment_method}`,
              details: {
                payment_id: payment.payment_id,
                amount: payment.amount,
                payment_method: payment.payment_method,
                payment_status: payment.payment_status || 'completed',
                notes: payment.notes || '',
                remaining_credit: payment.remaining_credit || 0
              }
            });
          });
        }
        checkComplete();
      }
    );

    // 4. Connection activities (activations/deactivations)
    this.db.all(
      `SELECT * FROM connection_activity 
       WHERE account_id = ? 
       ORDER BY activity_date ASC`,
      [accountId],
      (err, activities) => {
        if (err) {
          console.error("Database error fetching timeline activities:", err);
        } else if (activities) {
          activities.forEach(activity => {
            const isActivation = activity.activity_type === 'activate';
            timeline.push({
              type: isActivation ? 'connection_activated' : 'connection_deactivated',
              date: normalizeTimelineDate(activity.activity_date, null, '12:00:00'),
              title: isActivation ? 'Connection Activated' : 'Connection Deactivated',
              description: `Service connection ${isActivation ? 'activated' : 'deactivated'}${activity.reason ? ` - ${activity.reason}` : ''}`,
              details: {
                activity_id: activity.activity_id,
                reason: activity.reason || 'No reason specified',
                performed_by: activity.performed_by || 'System',
                previous_state: activity.previous_state,
                new_state: activity.new_state,
                notes: activity.notes || ''
              }
            });
          });
        }
        checkComplete();
      }
    );
  }

  // Calculate summary statistics for timeline
  calculateTimelineSummary(timeline, subscriber) {
    const summary = {
      total_events: timeline.length,
      total_bills: 0,
      total_payments: 0,
      total_paid: 0,
      current_balance: subscriber.opening_balance || 0,
      connection_changes: 0,
      last_payment_date: null,
      last_bill_date: subscriber.last_bill_date,
      service_status: subscriber.service_status || 'active'
    };

    timeline.forEach(event => {
      switch (event.type) {
        case 'bill_generated':
          summary.total_bills++;
          break;
        case 'payment_received':
          summary.total_payments++;
          summary.total_paid = roundCurrency(summary.total_paid + parseFloat(event.details.amount || 0));
          if (!summary.last_payment_date || event.date > summary.last_payment_date) {
            summary.last_payment_date = event.date;
          }
          break;
        case 'connection_activated':
        case 'connection_deactivated':
          summary.connection_changes++;
          break;
      }
    });

    return summary;
  }

  // Search subscribers by partial code for autocomplete
  searchSubscriberCodes(searchTerm) {
    return new Promise((resolve, reject) => {
      if (!searchTerm || searchTerm.length < 1) {
        resolve([]);
        return;
      }

      const query = `
        SELECT 
          account_id,
          subscriber_name,
          (street_id || '-' || connection_id) as subscriber_code,
          area,
          street,
          account_state,
          connection_state
        FROM subscribers 
        WHERE (street_id || '-' || connection_id) LIKE ?
          AND account_state = 1
        ORDER BY street_id ASC, connection_id ASC
        LIMIT 10
      `;
      
      this.db.all(query, [`%${searchTerm}%`], (err, rows) => {
        if (err) {
          console.error('Database error in searchSubscriberCodes:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Built-in MongoDB -> SQLite migrator (zero Python needed, atomic & duplicate-safe)
  async migrateFromMongo(options = {}) {
    const {
      mongoUri = "mongodb://localhost:27017/",
      mongoDb = "MasterDB",
      collectionName = "SubscriberTable",
      dryRun = false,
    } = options;

    const { MongoClient } = require("mongodb");
    const client = new MongoClient(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });

    const toFloat = (val, fallback = 0) => {
      if (val === null || val === undefined || val === "") return fallback;
      const n = Number(val);
      return Number.isFinite(n) ? roundCurrency(n) : fallback;
    };

    const toInt = (val) => {
      if (val === null || val === undefined || val === "") return null;
      const n = parseInt(val, 10);
      return Number.isInteger(n) ? n : null;
    };

    const toBoolInt = (val, fallback = 1) => {
      if (val === null || val === undefined || val === "") return fallback;
      if (typeof val === "boolean") return val ? 1 : 0;
      if (typeof val === "number") return val !== 0 ? 1 : 0;
      const s = String(val).trim().toLowerCase();
      if (["1", "true", "yes", "active", "connected"].includes(s)) return 1;
      if (["0", "false", "no", "inactive", "disconnected"].includes(s)) return 0;
      return fallback;
    };

    const toCleanStr = (val) =>
      val === null || val === undefined ? "" : String(val).trim();

    try {
      await client.connect();
      const collection = client.db(mongoDb).collection(collectionName);
      const docs = await collection.find({}).toArray();

      // Load existing subscriber signatures so deactivated & re-assigned accounts sharing
      // the same street_id-connection_id are preserved, while re-running migration stays duplicate-safe
      const makeRecordKey = (streetId, connectionId, name, boxNo, accountState) =>
        `${streetId}-${connectionId}|${String(name || "").trim().toLowerCase()}|${String(boxNo || "").trim().toLowerCase()}|${accountState}`;

      const existingRows = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT street_id, connection_id, subscriber_name, box_no, account_state
           FROM subscribers
           WHERE street_id IS NOT NULL AND connection_id IS NOT NULL`,
          [],
          (err, rows) => (err ? reject(err) : resolve(rows || []))
        );
      });
      const existingKeys = new Set(
        existingRows.map((r) =>
          makeRecordKey(
            r.street_id,
            r.connection_id,
            r.subscriber_name,
            r.box_no,
            r.account_state ?? 1
          )
        )
      );

      const toInsert = [];
      let skippedDuplicates = 0;
      let skippedInvalid = 0;

      for (const doc of docs) {
        const subscriberName = toCleanStr(doc.Subscribername);
        const streetId = toInt(doc.CB);
        const connectionId = toInt(doc.CA);

        if (!subscriberName || streetId === null || connectionId === null) {
          skippedInvalid++;
          continue;
        }

        const boxNo = toCleanStr(doc.BoxNO);
        const accountState = toBoolInt(doc.AC, 1);
        const recordKey = makeRecordKey(
          streetId,
          connectionId,
          subscriberName,
          boxNo,
          accountState
        );
        if (existingKeys.has(recordKey)) {
          skippedDuplicates++;
          continue;
        }

        const advanceRaw =
          doc.Advance !== undefined && doc.Advance !== null
            ? doc.Advance
            : doc.AdvanceAmt;
        const billingTypeRaw = doc.BillingType || doc.billing_type;
        const billingType =
          billingTypeRaw && String(billingTypeRaw).trim().toLowerCase() === "prepaid"
            ? "prepaid"
            : "postpaid";

        existingKeys.add(recordKey);
        toInsert.push({
          subscriber_name: subscriberName,
          street_id: streetId,
          connection_id: connectionId,
          box_no: boxNo,
          area: toCleanStr(doc.Area),
          street: toCleanStr(doc.Street),
          advance_amount: toFloat(advanceRaw, 0),
          subscription_amount: toFloat(doc.SubAmt, 0),
          opening_balance: toFloat(doc.OPbalance, 0),
          account_state: accountState,
          connection_state: toBoolInt(doc.Connection, 1),
          billing_type: billingType,
        });
      }

      if (dryRun || toInsert.length === 0) {
        return {
          success: true,
          data: {
            dryRun: Boolean(dryRun),
            totalFound: docs.length,
            migrated: dryRun ? 0 : toInsert.length,
            readyToMigrate: toInsert.length,
            skippedDuplicates,
            skippedInvalid,
            dbPath: this.dbPath || "",
          },
        };
      }

      // Insert all new subscribers atomically inside one transaction
      const db = this.db;
      await new Promise((resolve, reject) => {
        db.serialize(() => {
          db.run("BEGIN TRANSACTION");
          const stmt = db.prepare(
            `INSERT INTO subscribers (
              subscriber_name, street_id, connection_id, box_no, area, street,
              advance_amount, subscription_amount, opening_balance,
              account_state, connection_state, billing_type
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          );

          try {
            for (const row of toInsert) {
              stmt.run([
                row.subscriber_name,
                row.street_id,
                row.connection_id,
                row.box_no,
                row.area,
                row.street,
                row.advance_amount,
                row.subscription_amount,
                row.opening_balance,
                row.account_state,
                row.connection_state,
                row.billing_type,
              ]);
            }
          } catch (loopErr) {
            stmt.finalize();
            db.run("ROLLBACK");
            reject(loopErr);
            return;
          }

          stmt.finalize((finErr) => {
            if (finErr) {
              db.run("ROLLBACK");
              reject(finErr);
              return;
            }
            db.run("COMMIT", (commitErr) => {
              if (commitErr) {
                db.run("ROLLBACK");
                reject(commitErr);
              } else {
                resolve();
              }
            });
          });
        });
      });

      return {
        success: true,
        data: {
          dryRun: false,
          totalFound: docs.length,
          migrated: toInsert.length,
          readyToMigrate: toInsert.length,
          skippedDuplicates,
          skippedInvalid,
          dbPath: this.dbPath || "",
        },
      };
    } finally {
      await client.close().catch(() => {});
    }
  }

  // Close database connection
  close() {
    if (this.db) {
      this.db.close((err) => {
        if (err) {
          console.error("Error closing database:", err);
        } else {
          console.log("Database connection closed");
        }
      });
      this.db = null;
    }
  }
}

module.exports = DatabaseManager;
