# import sqlite3

# # Connect to masterdb (creates masterdb.db if not exists)
# conn = sqlite3.connect("masterdb.db")

# cursor = conn.cursor()

# # Create subscribers table
# cursor.execute("""
# CREATE TABLE IF NOT EXISTS subscribers (
#     account_id          INTEGER PRIMARY KEY AUTOINCREMENT,
#     subscriber_name     TEXT,
#     street_id           INTEGER,
#     connection_id       INTEGER,
#     box_no              TEXT,
#     area                TEXT,
#     street              TEXT,
#     subscription_amount REAL,
#     opening_balance     REAL,
#     account_state       BOOLEAN,
#     connection_state    BOOLEAN,
#     created_on          DATETIME DEFAULT CURRENT_TIMESTAMP,
#     last_bill_date      DATE
# );
# """)

# conn.commit()
# conn.close()

import sqlite3
from pymongo import MongoClient
from datetime import datetime

# --- MongoDB Setup ---
mongo_client = MongoClient("mongodb://localhost:27017/")  # adjust URI
mongo_db = mongo_client["MasterDB"]                       # your MongoDB name
mongo_collection = mongo_db["SubscriberTable"]            # your collection name

# --- SQLite Setup ---
sqlite_conn = sqlite3.connect("masterdb.db")
sqlite_cursor = sqlite_conn.cursor()

# Ensure table exists - matches db.js schema exactly
sqlite_cursor.execute("""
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
    created_on          DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_bill_date      DATE
);
""")

# --- Field Mapping ---
def map_document(doc):
    return {
        "subscriber_name": doc.get("Subscribername"),
        "street_id": doc.get("CB"),
        "connection_id": doc.get("CA"),
        "box_no": doc.get("BoxNO"),
        "area": doc.get("Area"),
        "street": doc.get("Street"),
        "subscription_amount": doc.get("SubAmt"),
        "opening_balance": doc.get("OPbalance"),
        "account_state": doc.get("AC"),
        "connection_state": doc.get("Connection"),
    }

# --- Migration Logic ---
for doc in mongo_collection.find():
    mapped = map_document(doc)

    sqlite_cursor.execute("""
        INSERT INTO subscribers (
            subscriber_name, street_id, connection_id, box_no, area, street, 
            subscription_amount, opening_balance, account_state, connection_state
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        mapped["subscriber_name"],
        mapped["street_id"],
        mapped["connection_id"],
        str(mapped["box_no"]),
        mapped["area"],
        mapped["street"],
        mapped["subscription_amount"],
        mapped["opening_balance"],
        int(mapped["account_state"]) if mapped["account_state"] is not None else None,
        int(mapped["connection_state"]) if mapped["connection_state"] is not None else None,
    ))

    print(f"Migrated: {mapped['subscriber_name']} | Street ID: {mapped['street_id']} | Connection ID: {mapped['connection_id']}")
    

sqlite_conn.commit()
sqlite_conn.close()
mongo_client.close()

print("✅ Migration complete: MongoDB → SQLite")
