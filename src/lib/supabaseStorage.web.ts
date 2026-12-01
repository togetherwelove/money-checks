import type { SupabaseAuthStorage } from "./supabaseStorage.shared";

export const authStorage: SupabaseAuthStorage = {
  getItem: async (key) => globalThis.localStorage.getItem(key),
  removeItem: async (key) => globalThis.localStorage.removeItem(key),
  setItem: async (key, value) => globalThis.localStorage.setItem(key, value),
};
