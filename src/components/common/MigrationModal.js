import React, { useState } from "react";
import { DatabaseService } from "../../services/databaseService";

const MigrationModal = ({ isOpen, onClose, onMigrationComplete }) => {
  const [mongoUri, setMongoUri] = useState("mongodb://localhost:27017/");
  const [mongoDb, setMongoDb] = useState("MasterDB");
  const [collectionName, setCollectionName] = useState("SubscriberTable");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const runMigration = async (dryRun) => {
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      const res = await DatabaseService.migrateFromMongo({
        mongoUri: mongoUri.trim() || "mongodb://localhost:27017/",
        mongoDb: mongoDb.trim() || "MasterDB",
        collectionName: collectionName.trim() || "SubscriberTable",
        dryRun,
      });

      if (res && res.success) {
        setResult(res.data);
        if (!dryRun && (res.data?.migrated || 0) > 0 && onMigrationComplete) {
          onMigrationComplete(res.data);
        }
      } else {
        setError(res?.error || "Migration failed. Check that MongoDB is running.");
      }
    } catch (err) {
      setError(err?.message || "Unexpected migration error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="ads-modal-blanket">
      <div className="ads-modal" style={{ maxWidth: "520px" }}>
        <div className="ads-modal-header">
          <div>
            <h3 className="text-base font-semibold">
              Migrate Data from MongoDB
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--ds-text-subtlest)" }}>
              Imports subscribers directly into your local CableSoft SQLite database
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            className="ads-btn ads-btn-subtle px-2 py-0.5 text-lg leading-none"
            aria-label="Close migration dialog"
          >
            ×
          </button>
        </div>

        <div className="ads-modal-body space-y-4">
          <div className="space-y-3">
            <div>
              <label className="ads-label">MongoDB Connection URI</label>
              <input
                type="text"
                value={mongoUri}
                onChange={(e) => setMongoUri(e.target.value)}
                disabled={running}
                placeholder="mongodb://localhost:27017/"
                className="ads-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="ads-label">Database Name</label>
                <input
                  type="text"
                  value={mongoDb}
                  onChange={(e) => setMongoDb(e.target.value)}
                  disabled={running}
                  placeholder="MasterDB"
                  className="ads-input"
                />
              </div>
              <div>
                <label className="ads-label">Collection Name</label>
                <input
                  type="text"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  disabled={running}
                  placeholder="SubscriberTable"
                  className="ads-input"
                />
              </div>
            </div>
          </div>

          <div
            className="p-3 rounded-lg text-xs space-y-1"
            style={{
              backgroundColor: "var(--ds-surface-sunken)",
              border: "1px solid var(--ds-border)",
              color: "var(--ds-text-subtle)",
            }}
          >
            <div>
              <strong>Duplicate-safe:</strong> Exact duplicate records are skipped on re-runs, while deactivated and re-assigned accounts sharing the same code are all preserved.
            </div>
            <div>
              <strong>Zero dependencies:</strong> Runs natively inside CableSoft — no Python installation required.
            </div>
          </div>

          {error && (
            <div className="ads-banner ads-banner-danger text-xs">
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              className={`ads-section-message ${
                result.dryRun
                  ? "ads-section-message-info"
                  : "ads-section-message-success"
              } flex-col gap-1.5`}
            >
              <div className="font-semibold text-xs">
                {result.dryRun
                  ? "Preview Complete (No Changes Written)"
                  : "Migration Completed Successfully"}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs ads-tabular w-full">
                <div>
                  Found in MongoDB: <strong>{result.totalFound}</strong>
                </div>
                <div>
                  {result.dryRun ? "Ready to import" : "Imported"}:{" "}
                  <strong>
                    {result.dryRun ? result.readyToMigrate : result.migrated}
                  </strong>
                </div>
                <div>
                  Skipped duplicates: <strong>{result.skippedDuplicates}</strong>
                </div>
                <div>
                  Skipped invalid: <strong>{result.skippedInvalid}</strong>
                </div>
              </div>
              {result.dbPath && (
                <div
                  className="text-[11px] truncate w-full pt-1"
                  style={{ color: "var(--ds-text-subtlest)" }}
                  title={result.dbPath}
                >
                  SQLite DB: {result.dbPath}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={running}
              className="ads-btn ads-btn-default"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => runMigration(true)}
              disabled={running}
              data-tooltip="Test connection and count records without modifying SQLite"
              className="ads-btn ads-btn-default"
            >
              {running ? "Running..." : "Test & Preview"}
            </button>
            <button
              type="button"
              onClick={() => runMigration(false)}
              disabled={running}
              data-tooltip="Import all new subscribers from MongoDB into your local SQLite database"
              className="ads-btn ads-btn-primary"
            >
              {running ? "Migrating..." : "Migrate Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MigrationModal;
