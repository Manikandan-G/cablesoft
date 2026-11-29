import React, { useState, useEffect, useCallback } from "react";
import DatabaseService from "../../services/databaseService";
import mobileSqliteService from "../../services/mobileSqliteService";

const formatBytes = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const BackupRestoreModal = ({ isOpen, onClose, onRestoreComplete }) => {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success'|'error', text: string }
  const [dbInfo, setDbInfo] = useState(null);
  const isMobile = DatabaseService.isMobile();

  const refreshDirectStatus = useCallback(async () => {
    if (!isMobile) return;
    try {
      const info = await mobileSqliteService.getDirectDbStatus();
      setDbInfo(info);
    } catch (err) {
      setStatus({ type: "error", text: err?.message || "Could not check Documents folder" });
    }
  }, [isMobile]);

  useEffect(() => {
    if (isOpen && isMobile) {
      setStatus(null);
      refreshDirectStatus();
    }
  }, [isOpen, isMobile, refreshDirectStatus]);

  // Re-check status automatically when user returns from Android's "All files access" Settings screen
  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const onFocus = () => refreshDirectStatus();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [isOpen, isMobile, refreshDirectStatus]);

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    setStatus(null);
    try {
      await mobileSqliteService.requestDirectDbPermission();
      await refreshDirectStatus();
    } catch (err) {
      setStatus({ type: "error", text: err?.message || "Failed to open permission settings" });
    }
  };

  const handleLoadFromDocuments = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await mobileSqliteService.importMasterDbFromDocuments();
      await refreshDirectStatus();
      setStatus({
        type: "success",
        text: `Loaded masterdb.db (${formatBytes(res.size)}) from Documents/CableSoftDB!`,
      });
      onRestoreComplete?.();
    } catch (err) {
      setStatus({
        type: "error",
        text: err?.message || "Failed to load masterdb.db from Documents/CableSoftDB",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToDocuments = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await mobileSqliteService.exportMasterDbToDocuments();
      await refreshDirectStatus();
      setStatus({
        type: "success",
        text: `Saved masterdb.db (${formatBytes(res.size)}) to Documents/CableSoftDB/masterdb.db!`,
      });
    } catch (err) {
      setStatus({
        type: "error",
        text: err?.message || "Failed to save masterdb.db to Documents/CableSoftDB",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(9, 30, 66, 0.54)" }}
      onClick={onClose}
    >
      <div
        className="ads-panel w-full max-w-md overflow-hidden"
        style={{ backgroundColor: "var(--ds-surface-overlay)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ads-panel-header flex items-center justify-between">
          <h3 className="text-sm font-bold" style={{ color: "var(--ds-text)" }}>
            Direct SQLite Sync (masterdb.db)
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="ads-btn ads-btn-subtle px-2 py-0.5 text-base"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {isMobile ? (
            <>
              <div
                className="p-3 rounded-lg text-xs space-y-1.5"
                style={{
                  backgroundColor: "var(--ds-surface-sunken)",
                  border: "1px solid var(--ds-border)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: "var(--ds-text)" }}>
                    Phone Folder
                  </span>
                  {dbInfo && (
                    <span
                      className={`ads-lozenge ${
                        !dbInfo.granted
                          ? "ads-lozenge-removed"
                          : dbInfo.docsDbExists
                          ? "ads-lozenge-success"
                          : "ads-lozenge-inprogress"
                      }`}
                    >
                      {!dbInfo.granted
                        ? "Permission Needed"
                        : dbInfo.docsDbExists
                        ? `Found (${formatBytes(dbInfo.docsDbSize)})`
                        : "Folder Ready"}
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] break-all" style={{ color: "var(--ds-text-subtle)" }}>
                  Documents/CableSoftDB/masterdb.db
                </div>
              </div>

              {dbInfo && !dbInfo.granted ? (
                <div className="space-y-2.5">
                  <p className="text-xs leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                    Allow <strong>All files access</strong> once so CableSoft can create{" "}
                    <code>Documents/CableSoftDB/</code> and read/write <code>masterdb.db</code> directly.
                  </p>
                  <button
                    type="button"
                    onClick={handleRequestPermission}
                    className="ads-btn ads-btn-primary w-full justify-center text-xs py-2.5"
                  >
                    Allow Documents Folder Access
                  </button>
                  <button
                    type="button"
                    onClick={refreshDirectStatus}
                    className="ads-btn ads-btn-default w-full justify-center text-xs py-2"
                  >
                    I Enabled It — Check Again
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                    Copy <code>masterdb.db</code> from your PC&apos;s{" "}
                    <code>Documents\CableSoftDB\</code> into your phone&apos;s{" "}
                    <code>Documents\CableSoftDB\</code> folder, then tap Load (or restart the app to auto-load).
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLoadFromDocuments}
                    className="ads-btn ads-btn-primary w-full justify-center text-xs py-2.5"
                  >
                    {busy ? "Loading..." : "Load masterdb.db from Documents/CableSoftDB"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveToDocuments}
                    className="ads-btn ads-btn-default w-full justify-center text-xs py-2.5"
                  >
                    {busy ? "Saving..." : "Save masterdb.db to Documents/CableSoftDB"}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                Your desktop SQLite database is stored directly at:
              </p>
              <div
                className="p-3 rounded-lg font-mono text-xs break-all"
                style={{
                  backgroundColor: "var(--ds-surface-sunken)",
                  border: "1px solid var(--ds-border)",
                  color: "var(--ds-text)",
                }}
              >
                Documents\CableSoftDB\masterdb.db
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--ds-text-subtle)" }}>
                To transfer to Android: close CableSoft on PC, copy <code>masterdb.db</code> into
                your phone&apos;s <code>Documents\CableSoftDB\masterdb.db</code>, and open CableSoft on
                your phone.
              </p>
            </div>
          )}

          {status && (
            <div
              className={`p-3 rounded-lg text-xs ${
                status.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30"
              }`}
            >
              {status.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BackupRestoreModal;
