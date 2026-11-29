import React from "react";
import { useTheme } from "../../contexts/ThemeContext";

const ThemeToggle = ({ className = "", compact = false }) => {
  const { toggleTheme, isDark } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className={`ads-btn ads-btn-subtle ${className}`}
      style={{
        padding: compact ? "5px 8px" : "5px 11px",
        borderRadius: "8px",
        border: "1px solid var(--ds-border)",
        backgroundColor: "transparent",
        color: "var(--ds-text)",
        fontSize: "13px",
        fontWeight: 500,
      }}
      title={`Switch to ${isDark ? "light" : "dark"} theme`}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
    >
      {/* Half-filled contrast circle icon matching atlassian.design's Theme button */}
      <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3a9 9 0 0 1 0 18V3z" fill="currentColor" />
      </svg>
      {!compact && <span className="hidden sm:inline">Theme</span>}
    </button>
  );
};

export default ThemeToggle;
