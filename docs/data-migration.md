# Data Migration Guide

## Automatic Schema Migrations

On every startup, `electron/database/db.js` runs `ensureSchemaMigrations()`, which safely inspects existing SQLite tables and adds new columns without data loss (for example, adding `billing_type TEXT DEFAULT 'postpaid'` to `subscribers` for existing databases).

## Legacy Data Import (`scripts/migrate.py`)

Use `scripts/migrate.py` to import subscriber records from legacy spreadsheets/databases into SQLite.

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
