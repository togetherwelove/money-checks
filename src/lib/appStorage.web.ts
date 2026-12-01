import type { AppStorage } from "./appStorage.shared";

const pendingValues = new Map<string, string | null>();

export const appStorage: AppStorage = {
  getItem(key) {
    if (pendingValues.has(key)) return pendingValues.get(key) ?? null;
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  removeItem(key) {
    try {
      globalThis.localStorage.removeItem(key);
      pendingValues.delete(key);
    } catch {
      pendingValues.set(key, null);
    }
  },
  setItem(key, value) {
    try {
      globalThis.localStorage.setItem(key, value);
      pendingValues.delete(key);
    } catch {
      pendingValues.set(key, value);
    }
  },
};
