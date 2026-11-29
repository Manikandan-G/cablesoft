import { useState, useEffect, useCallback } from "react";
import { DatabaseService, ValidationUtils } from "../services/databaseService";

// Custom hook for database operations
export const useDatabase = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  // --- SUBSCRIBER FUNCTIONS (declared before createItem/updateItem to avoid TDZ) ---

  const loadSubscribers = useCallback(
    async (accountState = 1, connectionState = null) => {
      setLoading(true);
      setError(null);

      try {
        const data = await DatabaseService.getAllSubscribers(
          accountState,
          connectionState
        );
        setItems(data);
      } catch (err) {
        setError(err.message);
        console.error("Failed to load subscribers:", err);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getSubscriberByCode = useCallback(async (code, accountState = 1) => {
    setError(null);

    try {
      const subscriber = await DatabaseService.getSubscriberByCode(
        code,
        accountState
      );
      return { success: true, data: subscriber };
    } catch (err) {
      setError(err.message);
      console.error("Failed to get subscriber:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const createSubscriber = useCallback(async (subscriberData) => {
    setError(null);

    const validation = ValidationUtils.validateSubscriber(subscriberData);
    if (!validation.isValid) {
      setError(validation.errors.join(", "));
      return { success: false, errors: validation.errors };
    }

    try {
      const cleanData = ValidationUtils.cleanSubscriberData(subscriberData);
      const newSubscriber = await DatabaseService.createSubscriber(cleanData);
      setItems((prevItems) => [newSubscriber, ...prevItems]);
      return { success: true, data: newSubscriber };
    } catch (err) {
      setError(err.message);
      console.error("Failed to create subscriber:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const updateSubscriber = useCallback(async (accountId, subscriberData) => {
    setError(null);

    const validation = ValidationUtils.validateSubscriber(subscriberData);
    if (!validation.isValid) {
      setError(validation.errors.join(", "));
      return { success: false, errors: validation.errors };
    }

    try {
      const cleanData = ValidationUtils.cleanSubscriberData(subscriberData);
      const updatedSubscriber = await DatabaseService.updateSubscriber(
        accountId,
        cleanData
      );
      setItems((prevItems) =>
        prevItems.map((item) =>
          item.account_id === accountId ? updatedSubscriber : item
        )
      );
      return { success: true, data: updatedSubscriber };
    } catch (err) {
      setError(err.message);
      console.error("Failed to update subscriber:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const updateAccountState = useCallback(async (accountId, accountState) => {
    setError(null);

    try {
      await DatabaseService.updateAccountState(accountId, accountState);
      // Remove the subscriber from the current active/deactivated list since its account_state changed
      setItems((prevItems) =>
        prevItems.filter((item) => item.account_id !== accountId)
      );
      return { success: true };
    } catch (err) {
      setError(err.message);
      console.error("Failed to update account state:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const updateConnectionState = useCallback(
    async (accountId, connectionState) => {
      setError(null);

      try {
        await DatabaseService.updateConnectionState(accountId, connectionState);
        setItems((prevItems) =>
          prevItems.map((item) =>
            item.account_id === accountId
              ? { ...item, connection_state: connectionState }
              : item
          )
        );
        return { success: true };
      } catch (err) {
        setError(err.message);
        console.error("Failed to update connection state:", err);
        return { success: false, error: err.message };
      }
    },
    []
  );

  // --- GENERAL ITEM FUNCTIONS ---

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await DatabaseService.getAllItems();
      setItems(data);
    } catch (err) {
      setError(err.message);
      console.error("Failed to load items:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const searchItems = useCallback(async (term) => {
    setLoading(true);
    setError(null);
    setSearchTerm(term);

    try {
      const data = await DatabaseService.searchItems(term);
      setItems(data);
    } catch (err) {
      setError(err.message);
      console.error("Failed to search items:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const createItem = useCallback(
    async (itemData) => {
      setError(null);

      if (itemData.subscriber_name || itemData.code) {
        return createSubscriber(itemData);
      }

      const validation = ValidationUtils.validateItem(itemData);
      if (!validation.isValid) {
        setError(validation.errors.join(", "));
        return { success: false, errors: validation.errors };
      }

      try {
        const cleanData = ValidationUtils.cleanItemData(itemData);
        const newItem = await DatabaseService.createItem(cleanData);
        setItems((prevItems) => [newItem, ...prevItems]);
        return { success: true, data: newItem };
      } catch (err) {
        setError(err.message);
        console.error("Failed to create item:", err);
        return { success: false, error: err.message };
      }
    },
    [createSubscriber]
  );

  const updateItem = useCallback(
    async (id, itemData) => {
      setError(null);

      if (itemData.subscriber_name || itemData.code || itemData.account_id) {
        return updateSubscriber(itemData.account_id || id, itemData);
      }

      const validation = ValidationUtils.validateItem(itemData);
      if (!validation.isValid) {
        setError(validation.errors.join(", "));
        return { success: false, errors: validation.errors };
      }

      try {
        const cleanData = ValidationUtils.cleanItemData(itemData);
        const updatedItem = await DatabaseService.updateItem(id, cleanData);
        setItems((prevItems) =>
          prevItems.map((item) => (item.id === id ? updatedItem : item))
        );
        return { success: true, data: updatedItem };
      } catch (err) {
        setError(err.message);
        console.error("Failed to update item:", err);
        return { success: false, error: err.message };
      }
    },
    [updateSubscriber]
  );

  const deleteItem = useCallback(async (id) => {
    setError(null);

    try {
      await DatabaseService.deleteItem(id);
      setItems((prevItems) => prevItems.filter((item) => item.id !== id));
      return { success: true };
    } catch (err) {
      setError(err.message);
      console.error("Failed to delete item:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const getItem = useCallback(async (id) => {
    setError(null);

    try {
      const item = await DatabaseService.getItem(id);
      return { success: true, data: item };
    } catch (err) {
      setError(err.message);
      console.error("Failed to get item:", err);
      return { success: false, error: err.message };
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchTerm("");
    loadSubscribers();
  }, [loadSubscribers]);

  return {
    items,
    loading,
    error,
    searchTerm,
    loadItems,
    searchItems,
    createItem,
    updateItem,
    deleteItem,
    getItem,
    clearError,
    clearSearch,
    loadSubscribers,
    getSubscriberByCode,
    createSubscriber,
    updateSubscriber,
    updateAccountState,
    updateConnectionState,
    hasItems: items.length > 0,
    itemCount: items.length,
    isSearching: searchTerm.length > 0,
  };
};

// Hook for app information with unmount guard
export const useAppInfo = () => {
  const [appVersion, setAppVersion] = useState("");
  const [platform, setPlatform] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadAppInfo = async () => {
      try {
        const [version, platformInfo] = await Promise.all([
          DatabaseService.isElectron()
            ? window.electronAPI.getVersion()
            : DatabaseService.isMobile()
            ? Promise.resolve("3.0.5")
            : Promise.resolve("Browser Mode"),
          DatabaseService.isElectron()
            ? window.electronAPI.system.platform()
            : DatabaseService.isMobile()
            ? Promise.resolve("android")
            : Promise.resolve("browser"),
        ]);

        if (isMounted) {
          setAppVersion(version);
          setPlatform(platformInfo);
        }
      } catch (error) {
        console.error("Failed to load app info:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadAppInfo();
    return () => {
      isMounted = false;
    };
  }, []);

  return {
    appVersion,
    platform,
    loading,
    isElectron: DatabaseService.isElectron(),
  };
};

export default useDatabase;
