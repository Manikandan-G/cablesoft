import React, { useState, useEffect, useRef, useCallback } from "react";
import { DatabaseService } from "../../services/databaseService";
import { useToast } from "../common/Toast";

const CODE_PATTERN = /^\d+-\d+$/;

const normalizeDateInput = (rawVal) => {
  if (!rawVal) return "";
  const str = String(rawVal).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
};

const SubscriberForm = ({
  onSubmit,
  onCancel,
  editingItem,
  setEditingItem,
  loading,
  error,
  currentSubmenu = "add",
  areas = [], // Will be passed from parent
  streets = [], // Will be passed from parent
  onActivateConnection,
  onDeactivateConnection,
  onActivateAccount,
  onDeactivateAccount,
  onSubscriberFound, // Callback when subscriber is found via code lookup
  existingSubscribers = [], // List of existing subscribers to check for duplicates
}) => {
  const [formData, setFormData] = useState({
    subscriber_name: "",
    code: "",
    box_no: "",
    area: "",
    street: "",
    advance_amount: "",
    subscription_amount: "",
    opening_balance: "",
    last_bill_date: "",
    billing_type: "postpaid",
  });

  const [lookupLoading, setLookupLoading] = useState(false);
  const [currentSubscriber, setCurrentSubscriber] = useState(null);
  const [isDuplicateCode, setIsDuplicateCode] = useState(false);
  const [duplicateMessage, setDuplicateMessage] = useState("");
  const prevSubmenuRef = useRef(currentSubmenu);
  const lastLookedUpCodeRef = useRef("");
  const toast = useToast();

  const resolveDropdownValue = useCallback((list, rawVal) => {
    if (rawVal === undefined || rawVal === null || rawVal === "") return "";
    const strVal = String(rawVal).trim();
    if (!strVal) return "";
    const lowerVal = strVal.toLowerCase();
    const match = list.find((item) => {
      const itemName = String(item.name ?? item).trim();
      const itemId = String(item.id ?? itemName).trim();
      return (
        itemName.toLowerCase() === lowerVal ||
        itemId.toLowerCase() === lowerVal
      );
    });
    return match ? String(match.id ?? match.name) : strVal;
  }, []);

  useEffect(() => {
    if (editingItem) {
      const normalizedCode =
        editingItem.code ||
        `${editingItem.street_id ?? ""}-${editingItem.connection_id ?? ""}`;
      lastLookedUpCodeRef.current = normalizedCode;
      setIsDuplicateCode(false);
      setDuplicateMessage("");
      setFormData({
        subscriber_name: editingItem.subscriber_name || "",
        code: normalizedCode,
        box_no:
          editingItem.box_no !== undefined && editingItem.box_no !== null
            ? String(editingItem.box_no)
            : "",
        area: resolveDropdownValue(areas, editingItem.area),
        street: resolveDropdownValue(streets, editingItem.street),
        advance_amount:
          editingItem.advance_amount !== undefined &&
          editingItem.advance_amount !== null
            ? editingItem.advance_amount
            : "",
        subscription_amount:
          editingItem.subscription_amount !== undefined &&
          editingItem.subscription_amount !== null
            ? editingItem.subscription_amount
            : "",
        opening_balance:
          editingItem.opening_balance !== undefined &&
          editingItem.opening_balance !== null
            ? editingItem.opening_balance
            : "",
        last_bill_date: normalizeDateInput(editingItem.last_bill_date),
        billing_type: editingItem.billing_type || "postpaid",
      });
      setCurrentSubscriber(editingItem);
    } else {
      lastLookedUpCodeRef.current = "";
      setFormData({
        subscriber_name: "",
        code: "",
        box_no: "",
        area: "",
        street: "",
        advance_amount: "",
        subscription_amount: "",
        opening_balance: "",
        last_bill_date: "",
        billing_type: "postpaid",
      });
      setCurrentSubscriber(null);
    }
  }, [editingItem, areas, streets, resolveDropdownValue]);

  // Reset form ONLY when submenu actually changes without an active editingItem
  useEffect(() => {
    if (prevSubmenuRef.current === currentSubmenu) return;
    prevSubmenuRef.current = currentSubmenu;
    if (editingItem) return;
    lastLookedUpCodeRef.current = "";
    setFormData({
      subscriber_name: "",
      code: "",
      box_no: "",
      area: "",
      street: "",
      advance_amount: "",
      subscription_amount: "",
      opening_balance: "",
      last_bill_date: "",
      billing_type: "postpaid",
    });
    setCurrentSubscriber(null);
    if (setEditingItem) setEditingItem(null);
  }, [currentSubmenu, editingItem, setEditingItem]);

  // Check for duplicate code in add mode
  const checkDuplicateCode = (code) => {
    if (currentSubmenu === "add" && code && code.includes("-")) {
      const existing = existingSubscribers.find(subscriber => 
        subscriber.code === code || 
        `${subscriber.street_id}-${subscriber.connection_id}` === code
      );
      
      if (existing) {
        setIsDuplicateCode(true);
        setDuplicateMessage(`Subscriber already exists with this code: ${existing.subscriber_name || existing.name}`);
        return true;
      } else {
        // Code is valid and not duplicate - reset form for fresh input
        setIsDuplicateCode(false);
        setDuplicateMessage("");
        resetFormExceptCode();
        return false;
      }
    } else {
      // Code is empty or invalid - reset form
      setIsDuplicateCode(false);
      setDuplicateMessage("");
      if (!code) {
        resetFormExceptCode();
      }
      return false;
    }
  };

  // Reset all form fields except code
  const resetFormExceptCode = () => {
    setFormData(prev => ({
      ...prev,
      subscriber_name: "",
      box_no: "",
      area: "",
      street: "",
      advance_amount: "",
      subscription_amount: "",
      opening_balance: "",
      last_bill_date: "",
    }));
    setCurrentSubscriber(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    // Check for duplicates when code field changes
    if (name === "code") {
      checkDuplicateCode(value);
    }
    
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCodeLookup = useCallback(
    async (code, { silentNotFound = false } = {}) => {
      const trimmed = (code || "").trim();
      if (!CODE_PATTERN.test(trimmed)) {
        return;
      }

      lastLookedUpCodeRef.current = trimmed;
      setLookupLoading(true);
      try {
        const accountState = currentSubmenu === "deactivated" ? 0 : 1;
        const subscriber = await DatabaseService.getSubscriberByCode(
          trimmed,
          accountState
        );

        if (subscriber) {
          const selectedAreaValue = resolveDropdownValue(areas, subscriber.area);
          const selectedStreetValue = resolveDropdownValue(streets, subscriber.street);

          setFormData((prev) => ({
            ...prev,
            subscriber_name: subscriber.subscriber_name || "",
            code: `${subscriber.street_id}-${subscriber.connection_id}`,
            box_no:
              subscriber.box_no !== undefined && subscriber.box_no !== null
                ? String(subscriber.box_no)
                : "",
            area: selectedAreaValue,
            street: selectedStreetValue,
            advance_amount:
              subscriber.advance_amount !== undefined &&
              subscriber.advance_amount !== null
                ? subscriber.advance_amount
                : "",
            subscription_amount:
              subscriber.subscription_amount !== undefined &&
              subscriber.subscription_amount !== null
                ? subscriber.subscription_amount
                : "",
            opening_balance:
              subscriber.opening_balance !== undefined &&
              subscriber.opening_balance !== null
                ? subscriber.opening_balance
                : "",
            last_bill_date: normalizeDateInput(subscriber.last_bill_date),
            billing_type: subscriber.billing_type || "postpaid",
          }));

          setCurrentSubscriber(subscriber);
          if (setEditingItem) setEditingItem(subscriber);
          toast.showSuccess("Subscriber found and loaded");

          if (onSubscriberFound) {
            onSubscriberFound(subscriber);
          }
        } else if (!silentNotFound) {
          toast.showWarning("No subscriber found with this code");
        }
      } catch (err) {
        console.error("Error looking up subscriber:", err);
        if (!silentNotFound) {
          toast.showError("Error searching for subscriber");
        }
      } finally {
        setLookupLoading(false);
      }
    },
    [currentSubmenu, areas, streets, resolveDropdownValue, setEditingItem, onSubscriberFound, toast]
  );

  // Auto-lookup subscriber after 350ms pause when typing a valid code in Edit / Deactivated lookup mode
  useEffect(() => {
    if (currentSubmenu === "add" || currentSubscriber) return undefined;
    const trimmed = (formData.code || "").trim();
    if (!CODE_PATTERN.test(trimmed) || trimmed === lastLookedUpCodeRef.current) {
      return undefined;
    }
    const timer = setTimeout(() => {
      handleCodeLookup(trimmed, { silentNotFound: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [formData.code, currentSubmenu, currentSubscriber, handleCodeLookup]);

  const handleCodeKeyDown = (e) => {
    if (e.key === "Enter" || e.key === "Tab") {
      if (e.key === "Enter" && !currentSubscriber) e.preventDefault();
      const trimmed = (e.target.value || "").trim();
      if (
        currentSubmenu !== "add" &&
        !currentSubscriber &&
        CODE_PATTERN.test(trimmed) &&
        trimmed !== lastLookedUpCodeRef.current
      ) {
        handleCodeLookup(trimmed);
      }
    }
  };

  const handleCodeBlur = (e) => {
    const trimmed = (e.target.value || "").trim();
    if (
      currentSubmenu !== "add" &&
      !currentSubscriber &&
      CODE_PATTERN.test(trimmed) &&
      trimmed !== lastLookedUpCodeRef.current
    ) {
      handleCodeLookup(trimmed, { silentNotFound: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Convert area and street IDs back to names for storage
      const selectedArea = areas.find(
        (area) => String(area.id ?? area.name) === String(formData.area)
      );
      const selectedStreet = streets.find(
        (street) => String(street.id ?? street.name) === String(formData.street)
      );

      // Include account_id when updating
      const submitData = {
        ...formData,
        area: selectedArea ? selectedArea.name : formData.area,
        street: selectedStreet ? selectedStreet.name : formData.street,
        // Convert empty last_bill_date to null
        last_bill_date: formData.last_bill_date || null,
        ...(currentSubscriber && { account_id: currentSubscriber.account_id }),
      };
      const result = await onSubmit(submitData);
      if (result && result.success) {
        toast.showSuccess(
          currentSubscriber
            ? "Subscriber updated successfully"
            : "Subscriber added successfully"
        );
        if (!currentSubscriber) {
          // Reset form after successful add
          setFormData({
            subscriber_name: "",
            code: "",
            box_no: "",
            area: "",
            street: "",
            advance_amount: "",
            subscription_amount: "",
            opening_balance: "",
            last_bill_date: "",
            billing_type: "postpaid",
          });
        }
      } else {
        const errorMsg =
          result?.error ||
          (Array.isArray(result?.errors) ? result.errors.join(", ") : null) ||
          "Failed to save subscriber";
        toast.showError(errorMsg);
      }
    } catch (error) {
      console.error("Form submission error:", error);
      toast.showError(error?.message || "Failed to save subscriber");
    }
  };

  const handleCancel = () => {
    if (setEditingItem) setEditingItem(null);
    setCurrentSubscriber(null);
    setFormData({
      subscriber_name: "",
      code: "",
      box_no: "",
      area: "",
      street: "",
      advance_amount: "",
      subscription_amount: "",
      opening_balance: "",
      last_bill_date: "",
      billing_type: "postpaid",
    });
    if (onCancel) onCancel();
  };

  const handleActivateConnection = async () => {
    if (!currentSubscriber) return;

    try {
      await onActivateConnection(currentSubscriber);
      // Update current subscriber state
      setCurrentSubscriber((prev) => ({ ...prev, connection_state: 1 }));
      toast.showSuccess("Connection activated successfully");
    } catch (error) {
      toast.showError("Failed to activate connection");
    }
  };

  const handleDeactivateConnection = async () => {
    console.log("SubscriberForm: handleDeactivateConnection called");
    console.log("SubscriberForm: currentSubscriber:", currentSubscriber);
    
    if (!currentSubscriber) {
      console.log("SubscriberForm: No currentSubscriber, returning");
      return;
    }

    try {
      console.log("SubscriberForm: Calling onDeactivateConnection with:", currentSubscriber);
      await onDeactivateConnection(currentSubscriber);
      // Update current subscriber state
      setCurrentSubscriber((prev) => ({ ...prev, connection_state: 0 }));
      toast.showSuccess("Connection deactivated successfully");
    } catch (error) {
      console.error("SubscriberForm: Error in handleDeactivateConnection:", error);
      toast.showError("Failed to deactivate connection");
    }
  };

  const handleActivateAccount = async () => {
    if (!currentSubscriber) return;

    try {
      await onActivateAccount(currentSubscriber);
      // Reset form and clear current subscriber
      setFormData({
        subscriber_name: "",
        code: "",
        box_no: "",
        area: "",
        street: "",
        advance_amount: "",
        subscription_amount: "",
        opening_balance: "",
        last_bill_date: "",
        billing_type: "postpaid",
      });
      setCurrentSubscriber(null);
      if (setEditingItem) setEditingItem(null);
      toast.showSuccess("Account activated successfully");
      if (onCancel) onCancel();
    } catch (error) {
      toast.showError("Failed to activate account");
    }
  };

  const handleDeactivateAccount = async () => {
    if (!currentSubscriber) return;

    try {
      await onDeactivateAccount(currentSubscriber);
      // Reset form and clear current subscriber
      setFormData({
        subscriber_name: "",
        code: "",
        box_no: "",
        area: "",
        street: "",
        advance_amount: "",
        subscription_amount: "",
        opening_balance: "",
        last_bill_date: "",
        billing_type: "postpaid",
      });
      setCurrentSubscriber(null);
      if (setEditingItem) setEditingItem(null);
      toast.showSuccess("Account deactivated successfully");
      if (onCancel) onCancel();
    } catch (error) {
      toast.showError("Failed to deactivate account");
    }
  };

  // Determine which buttons to show based on current submenu and item state
  const getVisibleButtons = () => {
    const buttons = {
      add: false,
      update: false,
      activateConnection: false,
      deactivateConnection: false,
      activateAccount: false,
      deactivateAccount: false,
    };

    switch (currentSubmenu) {
      case "add":
        buttons.add = true;
        break;

      case "edit":
        if (currentSubscriber) {
          buttons.update = true;
          buttons.deactivateAccount = true;
          // Show activate/deactivate connection based on current connection status
          if (currentSubscriber.connection_state === 1) {
            buttons.deactivateConnection = true;
          } else {
            buttons.activateConnection = true;
          }
        }
        break;

      case "deactivated":
        if (currentSubscriber) {
          buttons.update = true;
          buttons.activateAccount = true;
        }
        break;

      default:
        buttons.add = true;
    }

    return buttons;
  };

  const visibleButtons = getVisibleButtons();
  
  // Debug logging for button visibility
  console.log("SubscriberForm: Render - currentSubmenu:", currentSubmenu);
  console.log("SubscriberForm: Render - currentSubscriber:", currentSubscriber?.account_id, currentSubscriber?.connection_state);
  console.log("SubscriberForm: Render - visibleButtons:", visibleButtons);

  return (
    <div className="space-y-4">
      {error && (
        <div className="ads-banner ads-banner-danger">
          <span>{error}</span>
        </div>
      )}

      {isDuplicateCode && (
        <div className="ads-section-message ads-section-message-warning">
          <div>
            <strong>Duplicate code:</strong> Subscriber already exists:{" "}
            <span className="subscriber-name">
              {duplicateMessage.split(": ")[1]}
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="ads-label">Code (street-connection) *</label>
            <div className="relative">
              <input
                type="text"
                name="code"
                value={formData.code}
                onChange={handleChange}
                onKeyDown={handleCodeKeyDown}
                onBlur={handleCodeBlur}
                enterKeyHint="search"
                placeholder="e.g. 1-12"
                className="ads-input"
                required
              />
              {lookupLoading && (
                <div className="absolute right-2.5 top-2.5">
                  <div
                    className="animate-spin h-4 w-4 rounded-full border-2 border-t-transparent"
                    style={{ borderColor: "var(--ds-background-brand-bold)", borderTopColor: "transparent" }}
                  />
                </div>
              )}
            </div>
            <p className="text-[11px] mt-1" style={{ color: "var(--ds-text-subtlest)" }}>
              {currentSubmenu === "edit"
                ? "Press Enter to search active subscribers"
                : currentSubmenu === "deactivated"
                ? "Press Enter to search deactivated subscribers"
                : "Unique street-connection code"}
            </p>
          </div>

          <div>
            <label className="ads-label">Box No *</label>
            <input
              type="text"
              name="box_no"
              value={formData.box_no}
              onChange={handleChange}
              placeholder="STB / Box number"
              className="ads-input"
              disabled={isDuplicateCode}
              required
            />
          </div>
        </div>

        <div>
          <label className="ads-label">Subscriber Name *</label>
          <input
            type="text"
            name="subscriber_name"
            value={formData.subscriber_name}
            onChange={handleChange}
            className="ads-input subscriber-name"
            disabled={isDuplicateCode}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="ads-label">Area *</label>
            <select
              name="area"
              value={formData.area}
              onChange={handleChange}
              className="ads-select"
              disabled={isDuplicateCode}
              required
            >
              <option value="">Select Area</option>
              {formData.area &&
                !areas.some(
                  (area) => String(area.id ?? area.name) === String(formData.area)
                ) && (
                  <option value={formData.area}>{formData.area}</option>
                )}
              {areas.map((area) => (
                <option key={area.id || area.name} value={area.id || area.name}>
                  {area.name || area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ads-label">Street *</label>
            <select
              name="street"
              value={formData.street}
              onChange={handleChange}
              className="ads-select"
              disabled={isDuplicateCode}
              required
            >
              <option value="">Select Street</option>
              {formData.street &&
                !streets.some(
                  (street) =>
                    String(street.id ?? street.name) === String(formData.street)
                ) && (
                  <option value={formData.street}>{formData.street}</option>
                )}
              {streets.map((street) => (
                <option key={street.id || street.name} value={street.id || street.name}>
                  {street.name || street}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Billing Type (Prepaid vs Postpaid) */}
        <div>
          <label className="ads-label">Billing Type *</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                id: "postpaid",
                label: "Postpaid",
                hint: "30-day due + 7-day grace",
              },
              {
                id: "prepaid",
                label: "Prepaid",
                hint: "Pay upfront · 0-day grace",
              },
            ].map((opt) => {
              const active = (formData.billing_type || "postpaid") === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isDuplicateCode}
                  data-tooltip={
                    opt.id === "prepaid"
                      ? "Prepaid: bills are due immediately on bill date with 0-day grace"
                      : "Postpaid: bills get a 30-day due date plus 7-day grace period"
                  }
                  onClick={() =>
                    setFormData((prev) => ({ ...prev, billing_type: opt.id }))
                  }
                  className="px-3 py-2 rounded-lg text-left transition-colors"
                  style={{
                    backgroundColor: active
                      ? opt.id === "prepaid"
                        ? "var(--ds-background-accent-purple-subtler, #F3F0FF)"
                        : "var(--ds-background-selected)"
                      : "var(--ds-surface)",
                    border: active
                      ? opt.id === "prepaid"
                        ? "1.5px solid var(--ads-purple)"
                        : "1.5px solid var(--ds-border-accent-blue)"
                      : "1px solid var(--ds-border)",
                  }}
                >
                  <div
                    className="text-xs font-bold"
                    style={{
                      color: active
                        ? opt.id === "prepaid"
                          ? "var(--ads-purple)"
                          : "var(--ds-text-selected)"
                        : "var(--ds-text)",
                    }}
                  >
                    {opt.label}
                  </div>
                  <div
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--ds-text-subtlest)" }}
                  >
                    {opt.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="ads-label">Advance *</label>
            <input
              type="number"
              name="advance_amount"
              value={formData.advance_amount}
              onChange={handleChange}
              step="any"
              className="ads-input ads-tabular"
              disabled={isDuplicateCode}
              required
            />
          </div>

          <div>
            <label className="ads-label">Subscription *</label>
            <input
              type="number"
              name="subscription_amount"
              value={formData.subscription_amount}
              onChange={handleChange}
              step="any"
              className="ads-input ads-tabular"
              disabled={isDuplicateCode}
              required
            />
          </div>

          <div>
            <label className="ads-label">Opening Bal *</label>
            <input
              type="number"
              name="opening_balance"
              value={formData.opening_balance}
              onChange={handleChange}
              step="any"
              className="ads-input ads-tabular"
              disabled={isDuplicateCode}
              required
            />
          </div>
        </div>

        <div>
          <label className="ads-label">Last Bill Date</label>
          <div className="flex gap-2">
            <input
              type="date"
              name="last_bill_date"
              value={formData.last_bill_date}
              onChange={handleChange}
              className="ads-input flex-1"
              disabled={isDuplicateCode}
            />
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, last_bill_date: "" }))}
              disabled={isDuplicateCode}
              className="ads-btn ads-btn-secondary"
              title="Clear last bill date (set to null)"
            >
              Clear
            </button>
          </div>
          <p className="text-[11px] mt-1" style={{ color: "var(--ds-text-subtlest)" }}>
            Leave empty to allow immediate rebilling
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          {visibleButtons.add && (
            <button
              type="submit"
              disabled={loading || isDuplicateCode}
              className="ads-btn ads-btn-primary col-span-2 py-2"
            >
              {loading ? "Adding..." : "Add Subscriber"}
            </button>
          )}

          {visibleButtons.update && (
            <button
              type="submit"
              disabled={loading || isDuplicateCode}
              className="ads-btn ads-btn-primary py-2"
            >
              {loading ? "Updating..." : "Update"}
            </button>
          )}

          {visibleButtons.activateConnection && (
            <button
              type="button"
              onClick={handleActivateConnection}
              disabled={loading || isDuplicateCode}
              className="ads-btn py-2"
              style={{
                backgroundColor: "var(--ds-background-accent-green-subtler)",
                color: "var(--ds-text-accent-green)",
                borderColor: "var(--ds-border-accent-green)",
              }}
            >
              Activate Connection
            </button>
          )}

          {visibleButtons.deactivateConnection && (
            <button
              type="button"
              onClick={handleDeactivateConnection}
              disabled={loading || isDuplicateCode}
              className="ads-btn py-2"
              style={{
                backgroundColor: "var(--ds-background-accent-orange-subtler)",
                color: "var(--ds-text-accent-orange)",
                borderColor: "var(--ds-border-accent-orange)",
              }}
            >
              Deactivate Connection
            </button>
          )}

          {visibleButtons.activateAccount && (
            <button
              type="button"
              onClick={handleActivateAccount}
              disabled={loading || isDuplicateCode}
              className="ads-btn py-2"
              style={{
                backgroundColor: "var(--ds-background-accent-purple-subtler)",
                color: "var(--ds-text-accent-purple)",
                borderColor: "var(--ds-border-accent-purple)",
              }}
            >
              Activate Account
            </button>
          )}

          {visibleButtons.deactivateAccount && (
            <button
              type="button"
              onClick={handleDeactivateAccount}
              disabled={loading || isDuplicateCode}
              className="ads-btn ads-btn-danger py-2"
            >
              Deactivate Account
            </button>
          )}
        </div>

        {currentSubscriber && (
          <button
            type="button"
            onClick={handleCancel}
            className="ads-btn ads-btn-secondary w-full py-2"
          >
            Cancel
          </button>
        )}
      </form>
    </div>
  );
};

export default SubscriberForm;
