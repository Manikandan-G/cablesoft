# Billing & Payments Guide

This guide documents the financial rules, balance conventions, Prepaid/Postpaid behavior, and single/bulk billing workflows in CableSoft v3.

## Balance & Deposit Conventions

| Field | Convention |
| --- | --- |
| `subscribers.opening_balance > 0` | **Outstanding Debt** — subscriber owes money (displayed in red). |
| `subscribers.opening_balance < 0` | **Account Credit / Advance Payment** — credit available to auto-apply to future bills (displayed in green). |
| `subscribers.opening_balance = 0` | **Settled** — no balance due (displayed in green). |
| `subscribers.advance_amount` | **Refundable Security Deposit** — kept strictly separate and never modified by billing or payment math. |

## Prepaid vs. Postpaid Rules

Each subscriber has a `billing_type` column (`'postpaid'` default, or `'prepaid'`), configurable when adding or editing a subscriber:

| Behavior | Postpaid (Default) | Prepaid |
| --- | --- | --- |
| Default Bill Due Date | `bill_date + 30 days` | `bill_date` (due immediately) |
| Grace Period | 7 days past due (`grace_period`), then `suspended` | 0 days — immediately `suspended` / `Disconnect` when unpaid |
| Existing Credit (`opening_balance < 0`) | Auto-applied against new bill | Auto-applied against new bill |

## Single Bill Generation

- Available under **Billing → Single Invoice**.
- Each bill's `total_due` records **only** the current cycle's `subscription_amount` (never double-counting `opening_balance`).
- If `opening_balance < 0`, `credit_applied = min(subscription_amount, abs(opening_balance))`, `paid_amount = credit_applied`, and `status` is automatically derived as `paid`, `partial`, or `pending`.
- `subscribers.opening_balance` increments by `subscription_amount`, and `last_bill_date` updates to `bill_date`.
- Editing, cancelling, or deleting a bill executes atomically inside a SQLite transaction and recalculates `opening_balance` and `last_bill_date`.

## Bulk Bill Processing

- Available under **Billing → Bulk Billing**.
- Filter active subscribers by **Area**, cascading **Street**, **Connection Status** (`Connected Only`, `All Active Accounts`, `Disconnected Only`), **Billing Type** (`All`, `Postpaid Only`, `Prepaid Only`), and search query.
- **Duplicate-month safety guard**: Enabled by default (`Skip already billed in YYYY-MM`), skipping any subscriber with an existing non-cancelled bill in the selected month.
- Runs inside a **single atomic SQLite transaction** (`generateBulkBills` in `electron/database/db.js`) using prepared statements:
  - Postpaid subscribers receive the selected **Postpaid Due Date**.
  - Prepaid subscribers automatically receive `due_date = bill_date`.

## Payment Processing

- Supported payment methods across forms and reports: `cash`, `upi`, `bank_transfer`, `online`, `card`, `cheque`, and `other`.
- `processPayment` validates `amount > 0`, reads live `total_due - paid_amount` from `bills` inside a transaction, allocates payment across selected bills, persists `remaining_credit` on the payment record, and decrements `subscribers.opening_balance`.
- Editing or deleting a payment atomically reverts old `bill_payments` links on non-cancelled bills, re-allocates chronologically (on edit), and syncs `opening_balance`.
