import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  createContext,
  useContext,
} from "react";
import Icon from "./Icon";

const ToastContext = createContext();

const TOAST_TYPES = {
  SUCCESS: "success",
  ERROR: "error",
  WARNING: "warning",
  INFO: "info",
};

const TYPE_STYLES = {
  success: {
    backgroundColor: "var(--ds-background-accent-green-subtler)",
    color: "var(--ds-text-accent-green)",
    borderColor: "var(--ds-border-accent-green)",
  },
  error: {
    backgroundColor: "var(--ds-background-accent-red-subtler)",
    color: "var(--ds-text-accent-red)",
    borderColor: "var(--ds-border-accent-red)",
  },
  warning: {
    backgroundColor: "var(--ds-background-accent-orange-subtler)",
    color: "var(--ds-text-accent-orange)",
    borderColor: "var(--ds-border-accent-orange)",
  },
  info: {
    backgroundColor: "var(--ds-background-accent-blue-subtler)",
    color: "var(--ds-text-accent-blue)",
    borderColor: "var(--ds-border-accent-blue)",
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = TOAST_TYPES.INFO, duration = 4000) => {
      const id = Date.now() + Math.random();
      const newToast = { id, message, type, duration };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((toast) => toast.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    []
  );

  // Clear all pending timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const showSuccess = useCallback(
    (message, duration) => addToast(message, TOAST_TYPES.SUCCESS, duration),
    [addToast]
  );
  const showError = useCallback(
    (message, duration) => addToast(message, TOAST_TYPES.ERROR, duration),
    [addToast]
  );
  const showWarning = useCallback(
    (message, duration) => addToast(message, TOAST_TYPES.WARNING, duration),
    [addToast]
  );
  const showInfo = useCallback(
    (message, duration) => addToast(message, TOAST_TYPES.INFO, duration),
    [addToast]
  );

  const contextValue = useMemo(
    () => ({
      addToast,
      removeToast,
      showSuccess,
      showError,
      showWarning,
      showInfo,
    }),
    [addToast, removeToast, showSuccess, showError, showWarning, showInfo]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

const ToastContainer = ({ toasts, removeToast }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onRemove={removeToast} />
      ))}
    </div>
  );
};

const Toast = ({ toast, onRemove }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leaveTimerRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 10);
    return () => {
      clearTimeout(timer);
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const handleClose = () => {
    setIsLeaving(true);
    leaveTimerRef.current = setTimeout(() => onRemove(toast.id), 300);
  };

  const visibilityStyles =
    isVisible && !isLeaving
      ? "translate-x-0 opacity-100"
      : "translate-x-full opacity-0";

  const typeStyles = TYPE_STYLES[toast.type] || TYPE_STYLES.info;

  const getIcon = () => {
    const iconProps = { className: "h-5 w-5 mr-2 flex-shrink-0" };
    switch (toast.type) {
      case TOAST_TYPES.SUCCESS:
        return (
          <Icon
            path="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            {...iconProps}
          />
        );
      case TOAST_TYPES.ERROR:
        return (
          <Icon
            path="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
            {...iconProps}
          />
        );
      case TOAST_TYPES.WARNING:
        return (
          <Icon
            path="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            {...iconProps}
          />
        );
      case TOAST_TYPES.INFO:
      default:
        return (
          <Icon
            path="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            {...iconProps}
          />
        );
    }
  };

  return (
    <div
      className={`flex items-center max-w-xs transition-all duration-300 ease-in-out transform ds-card-raised ${visibilityStyles}`}
      style={{
        ...typeStyles,
        padding: "var(--ds-space-200)",
        marginBottom: "var(--ds-space-100)",
        borderRadius: "var(--ds-border-radius)",
        border: `1px solid ${typeStyles.borderColor}`,
        boxShadow: "var(--ds-shadow-raised)",
      }}
    >
      {getIcon()}
      <div
        className="flex-1 ds-body"
        style={{
          marginRight: "var(--ds-space-100)",
          fontSize: "var(--ds-font-size-100)",
          fontWeight: "var(--ds-font-weight-medium)",
        }}
      >
        {toast.message}
      </div>
      <button
        onClick={handleClose}
        className="ds-button ds-button-subtle hover:opacity-75 transition-opacity"
        style={{
          marginLeft: "auto",
          backgroundColor: "transparent",
          border: "none",
          color: "currentColor",
          padding: "var(--ds-space-050)",
          minWidth: "auto",
          height: "auto",
        }}
      >
        <Icon path="M6 18L18 6M6 6l12 12" className="h-4 w-4" />
      </button>
    </div>
  );
};

export default Toast;
