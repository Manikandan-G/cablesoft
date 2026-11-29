import React, { useState, useEffect } from "react";

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const UpdateBanner = () => {
  const [updateState, setUpdateState] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const updater = window.electronAPI?.updater;
    if (!updater) return;

    updater
      .getStatus()
      .then((res) => {
        if (res?.success && res.data) {
          setUpdateState(res.data);
        }
      })
      .catch(() => {});

    const unsubscribe = updater.onStatus((state) => {
      setUpdateState(state);
      setDismissed(false);
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  if (!updateState || dismissed) return null;

  const { status, availableVersion, currentVersion, percent, transferred, total, error, manual } =
    updateState;

  // Don't show idle or silent background "not-available" / "checking" / "error" noise
  if (status === "idle") return null;
  if (!manual && (status === "checking" || status === "not-available" || status === "error")) {
    return null;
  }

  const handleDownload = () => {
    window.electronAPI?.updater?.downloadUpdate();
  };

  const handleInstall = () => {
    window.electronAPI?.updater?.installUpdate();
  };

  const bannerClass =
    status === "downloaded"
      ? "ads-banner ads-banner-success"
      : status === "error"
      ? "ads-banner ads-banner-danger"
      : status === "available" || status === "downloading"
      ? "ads-banner ads-banner-info"
      : "ads-banner ads-banner-info";

  return (
    <div
      className={`mx-6 mt-3 flex-shrink-0 justify-between flex-wrap gap-3 ${bannerClass}`}
      style={{
        backgroundColor:
          status === "available" || status === "downloading" || status === "checking" || status === "not-available" || status === "dev-mode"
            ? "var(--ds-background-information, #E9F2FF)"
            : undefined,
        color:
          status === "available" || status === "downloading" || status === "checking" || status === "not-available" || status === "dev-mode"
            ? "var(--ds-text-information, #0055CC)"
            : undefined,
        border: "1px solid var(--ds-border)",
      }}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {status === "checking" && (
          <span className="text-xs font-medium">
            Checking GitHub Releases for updates (current v{currentVersion})...
          </span>
        )}

        {status === "not-available" && (
          <span className="text-xs font-medium">
            CableSoft v{currentVersion} is up to date.
          </span>
        )}

        {status === "dev-mode" && (
          <span className="text-xs font-medium">
            Auto-updates are active in installed production builds (currently running in dev mode, v{currentVersion}).
          </span>
        )}

        {status === "available" && (
          <span className="text-xs font-medium">
            New update <strong>v{availableVersion}</strong> is available (current v{currentVersion}).
          </span>
        )}

        {status === "downloading" && (
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <span className="text-xs font-medium whitespace-nowrap ads-tabular">
              Downloading v{availableVersion}: {percent}% ({formatBytes(transferred)} / {formatBytes(total)})
            </span>
            <div
              className="flex-1 h-2 rounded-full overflow-hidden min-w-[100px]"
              style={{ backgroundColor: "rgba(0,0,0,0.12)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.min(100, Math.max(0, percent || 0))}%`,
                  backgroundColor: "var(--ads-blue)",
                }}
              />
            </div>
          </div>
        )}

        {status === "downloaded" && (
          <span className="text-xs font-medium">
            Update <strong>v{availableVersion}</strong> downloaded and ready to install. Your database will be preserved.
          </span>
        )}

        {status === "error" && (
          <span className="text-xs font-medium">
            Update check failed: {error || "Unable to reach GitHub Releases"}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {status === "available" && (
          <button
            type="button"
            onClick={handleDownload}
            className="ads-btn ads-btn-primary text-xs py-1 px-3"
          >
            Download Update
          </button>
        )}

        {status === "downloaded" && (
          <button
            type="button"
            onClick={handleInstall}
            className="ads-btn ads-btn-primary text-xs py-1 px-3"
          >
            Restart &amp; Install
          </button>
        )}

        {status !== "downloading" && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="ads-btn ads-btn-subtle px-1.5 py-0.5 text-base leading-none"
            aria-label="Dismiss update notification"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};

export default UpdateBanner;
