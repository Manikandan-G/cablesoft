# Connection Activity Tracking

CableSoft v3 logs every cable service activation and deactivation automatically in SQLite.

## Database Schema

Table `connection_activity` (created automatically in `electron/database/db.js`):

| Column | Type | Description |
| --- | --- | --- |
| `activity_id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | Unique event ID |
| `account_id` | `INTEGER NOT NULL` | References `subscribers(account_id)` |
| `activity_type` | `TEXT NOT NULL` | `'activate'` or `'deactivate'` |
| `previous_state` | `BOOLEAN` | Previous `connection_state` (`0` or `1`) |
| `new_state` | `BOOLEAN` | New `connection_state` (`0` or `1`) |
| `activity_date` | `DATETIME DEFAULT CURRENT_TIMESTAMP` | Event timestamp |
| `reason` | `TEXT` | Reason for state change |
| `performed_by` | `TEXT` | Operator / system user |
| `notes` | `TEXT` | Optional notes |

## Atomic State Updates

`dbManager.updateConnectionStateWithLogging()` updates `subscribers.connection_state` and inserts the corresponding `connection_activity` record inside a single SQLite transaction (`BEGIN TRANSACTION` … `COMMIT`).

## Reporting & Timeline

- **Reports → Connection Activity**: Filter by date range, Area, Street, Subscriber Code, or activity type (`All`, `Activated`, `Deactivated`), toggle visible columns, and export to CSV.
- **Reports → Subscriber Timeline**: Displays all activations and deactivations inline alongside account creation, bills, and payments.
