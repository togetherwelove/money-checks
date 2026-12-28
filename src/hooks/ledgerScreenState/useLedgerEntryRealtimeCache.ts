import { useEffect, type Dispatch, type RefObject, type SetStateAction } from "react";
import { LedgerQueryConfig, LedgerRealtimeConfig } from "../../constants/ledgerQueries";
import { resolveLedgerEntryTargetMemberId } from "../../lib/ledgerEntryMetadata";
import {
  type LedgerEntryRealtimePayload,
  resolveChangedLedgerEntryRow,
  resolveDeletedLedgerEntryId,
  subscribeToLedgerEntryChanges,
} from "../../lib/ledgerEntryRealtime";
import { mapLedgerEntryRow } from "../../utils/ledgerMapper";
import { updateBookEntryCache } from "./bookEntryCache";
import {
  findCachedEntry,
  removeEntryFromCache,
  upsertEntryInCachedMonth,
  type LedgerEntryCache,
} from "./ledgerEntryCache";
import { createRealtimeMemberNames } from "./realtimeMemberNames";

export function useLedgerEntryRealtimeCache(
  activeBookId: string | null,
  setEntryCacheByBookId: Dispatch<SetStateAction<Record<string, LedgerEntryCache>>>,
  refreshLedgerRef: RefObject<((invalidateCachedMonths?: boolean) => Promise<void>) | null>,
  invalidateSummary: () => void,
) {
  useEffect(() => {
    if (!activeBookId) {
      return;
    }

    let disposed = false;
    const pendingRows = new Map<string, symbol>();
    let memberNames: ReturnType<typeof createRealtimeMemberNames> | null = null;
    let summaryTimer: ReturnType<typeof setTimeout> | null = null;
    const cancelPendingChanges = () => {
      if (summaryTimer !== null) clearTimeout(summaryTimer);
      summaryTimer = null;
      pendingRows.clear();
      memberNames?.dispose();
      memberNames = null;
    };
    const handleLedgerEntryChange = async (payload: LedgerEntryRealtimePayload) => {
      if (payload.eventType === "DELETE") {
        const deletedEntryId = resolveDeletedLedgerEntryId(payload);
        if (!deletedEntryId) {
          return;
        }

        pendingRows.delete(deletedEntryId);
        setEntryCacheByBookId((currentCacheByBookId) =>
          updateBookEntryCache(currentCacheByBookId, activeBookId, (currentCache) =>
            removeEntryFromCache(currentCache, deletedEntryId),
          ),
        );
        return;
      }

      const changedRow = resolveChangedLedgerEntryRow(payload);
      const revision = Symbol();
      pendingRows.set(changedRow.id, revision);
      const authorUserId = changedRow.user_id;
      const targetMemberUserId = resolveLedgerEntryTargetMemberId(changedRow);
      const names = (memberNames ??= createRealtimeMemberNames());
      const authorName = await names.resolve(authorUserId, changedRow.id, "load_entry_author_name");
      if (names.signal.aborted || pendingRows.get(changedRow.id) !== revision) return;
      const targetMemberName = await names.resolve(
        targetMemberUserId,
        changedRow.id,
        "load_entry_target_member_name",
      );
      if (names.signal.aborted || pendingRows.get(changedRow.id) !== revision) return;
      pendingRows.delete(changedRow.id);

      setEntryCacheByBookId((currentCacheByBookId) =>
        updateBookEntryCache(currentCacheByBookId, activeBookId, (currentCache) => {
          const currentEntry = findCachedEntry(currentCache, changedRow.id);
          if (
            currentEntry?.updatedAt &&
            Date.parse(currentEntry.updatedAt) > Date.parse(changedRow.updated_at)
          ) {
            return currentCache;
          }
          const nextEntry = mapLedgerEntryRow(
            changedRow,
            currentEntry?.authorId === authorUserId
              ? (currentEntry.authorName ?? authorName)
              : authorName,
          );
          return upsertEntryInCachedMonth(removeEntryFromCache(currentCache, changedRow.id), {
            ...nextEntry,
            authorHasBookAccess: authorUserId ? (currentEntry?.authorHasBookAccess ?? true) : false,
            targetMemberHasBookAccess: targetMemberUserId
              ? (currentEntry?.targetMemberHasBookAccess ?? true)
              : false,
            targetMemberName,
          });
        }),
      );
    };

    const unsubscribe = subscribeToLedgerEntryChanges({
      bookId: activeBookId,
      channelScope: LedgerRealtimeConfig.calendarChannelScope,
      onPause: cancelPendingChanges,
      onResync: () => {
        void refreshLedgerRef.current?.(true);
      },
      onChange: (payload) => {
        if (disposed) return;
        if (summaryTimer === null) {
          summaryTimer = setTimeout(() => {
            summaryTimer = null;
            invalidateSummary();
          }, LedgerQueryConfig.realtimeRefreshDelayMs);
        }
        void handleLedgerEntryChange(payload);
      },
    });
    return () => {
      disposed = true;
      cancelPendingChanges();
      unsubscribe();
    };
  }, [activeBookId, invalidateSummary]);
}
