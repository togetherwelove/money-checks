import {
  DEFAULT_MEMBER_DISPLAY_NAME,
  DELETED_MEMBER_DISPLAY_NAME,
} from "../../constants/ledgerDisplay";
import { logAppError } from "../../lib/logAppError";
import { fetchProfileDisplayName } from "../../lib/profiles";

// Share only in-flight lookups. The profile cache owns completed names.
export function createRealtimeMemberNames() {
  const controller = new AbortController();
  const { signal } = controller;
  const pending = new Map<string, Promise<string>>();

  function resolve(userId: string | null, entryId: string, step: string) {
    if (!userId) return DELETED_MEMBER_DISPLAY_NAME;
    const existing = pending.get(userId);
    if (existing) return existing;

    const request = fetchProfileDisplayName(userId, signal)
      .then((name) => name.trim() || DEFAULT_MEMBER_DISPLAY_NAME)
      .catch((error) => {
        if (!signal.aborted) logAppError("LedgerEntries", error, { entryId, step, userId });
        return DEFAULT_MEMBER_DISPLAY_NAME;
      })
      .finally(() => pending.delete(userId));
    pending.set(userId, request);
    return request;
  }

  return {
    resolve,
    signal,
    dispose() {
      controller.abort();
      pending.clear();
    },
  };
}
