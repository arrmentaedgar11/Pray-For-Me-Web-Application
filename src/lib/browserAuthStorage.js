function tryStorage(operation) {
  try {
    return operation();
  } catch {
    return null;
  }
}

function userIdFromStorage(value) {
  return tryStorage(() => JSON.parse(value)?.user?.id);
}

export function createBrowserAuthStorage(storageKey, browser = globalThis.window) {
  const local = tryStorage(() => browser?.localStorage);
  const tab = tryStorage(() => browser?.sessionStorage);
  const memory = new Map();
  const deletedAccounts = new Set();
  const deletionNotice = `${storageKey}-account-deleted-notice`;
  const isSessionKey = (key) => key === storageKey || key === `${storageKey}-user`;
  const markerKey = (userId) => `${storageKey}-deleted-${userId}`;

  function isDeletedAccount(userId) {
    if (!userId) return false;
    const marker = markerKey(userId);
    return deletedAccounts.has(userId) ||
      tryStorage(() => local?.getItem(marker)) === "1" ||
      tryStorage(() => tab?.getItem(marker)) === "1";
  }

  const storage = {
    getItem(key) {
      const value = memory.get(key) ?? tryStorage(() => local?.getItem(key)) ?? null;
      return isSessionKey(key) && isDeletedAccount(userIdFromStorage(value)) ? null : value;
    },
    setItem(key, value) {
      // An in-flight refresh in this or another updated tab can finish late.
      if (isSessionKey(key) && isDeletedAccount(userIdFromStorage(value))) return;
      const saved = local && tryStorage(() => {
        local.setItem(key, value);
        return true;
      });
      if (saved) memory.delete(key);
      else memory.set(key, value);
    },
    removeItem(key) {
      memory.delete(key);
      tryStorage(() => local?.removeItem(key));
    },
  };

  function completeDeletion(result, userId) {
    if (!userId || result?.error !== null || result.response?.status !== 200 ||
      result.data?.code !== "deleted") return false;

    deletedAccounts.add(userId);
    const marker = markerKey(userId);
    tryStorage(() => local?.setItem(marker, "1"));
    tryStorage(() => tab?.setItem(marker, "1"));

    for (const key of [storageKey, `${storageKey}-user`]) {
      if (userIdFromStorage(memory.get(key)) === userId) memory.delete(key);
      tryStorage(() => {
        if (userIdFromStorage(local?.getItem(key)) === userId) local.removeItem(key);
      });
    }

    tryStorage(() => tab?.setItem(deletionNotice, "1"));
    // The server has removed the Auth sessions. Leave the document so no
    // cached client state survives, without waiting for a logout request.
    browser.location.replace("/login");
    return true;
  }

  function consumeDeletionNotice() {
    if (tryStorage(() => tab?.getItem(deletionNotice)) !== "1") return false;
    tryStorage(() => tab?.removeItem(deletionNotice));
    return true;
  }

  return { storage, isDeletedAccount, completeDeletion, consumeDeletionNotice };
}
