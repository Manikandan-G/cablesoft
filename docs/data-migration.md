# Data Migration Guide

## Automatic Schema Migrations

On every startup, `electron/database/db.js` runs `ensureSchemaMigrations()`, which safely inspects existing SQLite tables and adds new columns without data loss (for example, adding `billing_type TEXT DEFAULT 'postpaid'` to `subscribers` for existing databases).

## Built-In MongoDB → SQLite Migration (`Migrate DB`)

CableSoft v3 includes a native Node.js MongoDB migrator directly inside the desktop app (no external scripts or Python required):

1. Click **Migrate DB** in the top navigation bar.
2. Confirm your **MongoDB Connection URI** (`mongodb://localhost:27017/`), **Database Name** (`MasterDB`), and **Collection Name** (`SubscriberTable`).
3. Click **Test & Preview** to verify the connection and inspect record counts without modifying SQLite.
4. Click **Migrate Now** to import all subscribers atomically into `<Documents>\CableSoftDB\masterdb.db` (created automatically if missing). Exact duplicate records are skipped on re-runs, while deactivated and re-assigned accounts sharing the same code are all preserved.

### Post-Migration Validation Queries

```sql
-- 1. Verify total migrated subscribers
SELECT COUNT(*) AS total_migrated FROM subscribers;

-- 2. Find subscribers missing a monthly subscription amount
SELECT subscriber_name, street_id, connection_id
FROM subscribers
WHERE subscription_amount <= 0;

-- 3. Check subscribers with NULL last_bill_date (ready for first billing)
SELECT subscriber_name, area, street_id, connection_id
FROM subscribers
WHERE last_bill_date IS NULL
ORDER BY area, street_id, connection_id;

-- 4. Verify subscriber codes & billing types
SELECT subscriber_name,
       (street_id || '-' || connection_id) AS subscriber_code,
       COALESCE(billing_type, 'postpaid') AS billing_type,
       subscription_amount,
       opening_balance,
       advance_amount
FROM subscribers
LIMIT 20;
```

### Bulk Update Examples

```sql
-- Set subscription amount by area
UPDATE subscribers
SET subscription_amount = 500
WHERE area = 'V.O.C NAGAR';

-- Switch specific subscribers to Prepaid
UPDATE subscribers
SET billing_type = 'prepaid'
WHERE street_id = 1 AND connection_id IN (1, 2, 3);
```
