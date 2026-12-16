import { useCallback, useEffect, useRef, useState } from "react";

import { LedgerQueryConfig } from "../constants/ledgerQueries";
import { NotificationBadgeDatabase } from "../constants/notificationBadges";
import { subscribeInForeground } from "../lib/foregroundChannel";
import { logAppError } from "../lib/logAppError";
import {
  type NotificationBadgeScope,
  type NotificationBadgeSnapshot,
  createEmptyNotificationBadgeSnapshot,
  dismissPresentedNotificationBadges,
  fetchNotificationBadgeSnapshot,
  markNotificationBadgeScopeRead,
  readCachedNotificationBadgeSnapshot,
  resolveSnapshotAfterReadingScope,
  writeCachedNotificationBadgeSnapshot,
} from "../lib/notifications/notificationBadges";

type NotificationBadgesState = {
  hasResolved: boolean;
  markRead: (bookId: string, scope: NotificationBadgeScope) => Promise<boolean>;
  refresh: () => Promise<void>;
  snapshot: NotificationBadgeSnapshot;
  syncRevision: number;
};

export function useNotificationBadges(userId: string): NotificationBadgesState {
  const cachedSnapshotRef = useRef<NotificationBadgeSnapshot | null | undefined>(undefined);
  if (cachedSnapshotRef.current === undefined) {
    cachedSnapshotRef.current = readCachedNotificationBadgeSnapshot(userId);
  }
  const [snapshot, setSnapshot] = useState(
    cachedSnapshotRef.current ?? createEmptyNotificationBadgeSnapshot(),
  );
  const [hasResolved, setHasResolved] = useState(cachedSnapshotRef.current !== null);
  const [syncRevision, setSyncRevision] = useState(0);
  const reads = useRef<{
    userId: string;
    controller: AbortController;
    pending: Promise<void> | null;
    queued: boolean;
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  const activeMarkKeysRef = useRef(new Set<string>());

  const applySnapshot = useCallback(
    (nextSnapshot: NotificationBadgeSnapshot) => {
      setSnapshot(nextSnapshot);
      writeCachedNotificationBadgeSnapshot(userId, nextSnapshot);
      setHasResolved(true);
      setSyncRevision((currentRevision) => currentRevision + 1);
    },
    [userId],
  );

  const refresh = useCallback(async () => {
    const current = reads.current;
    if (!current || current.userId !== userId) return;
    if (current.timer !== null) {
      clearTimeout(current.timer);
      current.timer = null;
    }
    if (current.pending) {
      current.queued = true;
      return current.pending;
    }

    const { signal } = current.controller;
    const load = async () => {
      do {
        current.queued = false;
        try {
          const nextSnapshot = await fetchNotificationBadgeSnapshot(signal);
          if (!signal.aborted && !current.queued) applySnapshot(nextSnapshot);
        } catch (error) {
          if (signal.aborted || current.queued) continue;
          setHasResolved(true);
          logAppError("NotificationBadges", error, { step: "fetch_notification_badge_state" });
        }
      } while (current.queued && !signal.aborted);
      current.pending = null;
    };

    current.pending = load();
    return current.pending;
  }, [applySnapshot, userId]);

  const markRead = useCallback(
    async (bookId: string, scope: NotificationBadgeScope) => {
      const markKey = `${bookId}:${scope}`;
      if (activeMarkKeysRef.current.has(markKey)) {
        return false;
      }

      activeMarkKeysRef.current.add(markKey);
      try {
        await markNotificationBadgeScopeRead(bookId, scope);
        setSnapshot((currentSnapshot) => {
          const nextSnapshot = resolveSnapshotAfterReadingScope(currentSnapshot, bookId, scope);
          if (nextSnapshot !== currentSnapshot) {
            writeCachedNotificationBadgeSnapshot(userId, nextSnapshot);
          }
          return nextSnapshot;
        });

        void dismissPresentedNotificationBadges(bookId, scope).catch((error) => {
          logAppError("NotificationBadges", error, {
            bookId,
            scope,
            step: "dismiss_presented_notification_badges",
          });
        });
        void refresh();
        return true;
      } catch (error) {
        logAppError("NotificationBadges", error, {
          bookId,
          scope,
          step: "mark_notification_badges_read",
        });
        return false;
      } finally {
        activeMarkKeysRef.current.delete(markKey);
      }
    },
    [refresh, userId],
  );

  useEffect(() => {
    const current = {
      userId,
      controller: new AbortController(),
      pending: null,
      queued: false,
      timer: null as ReturnType<typeof setTimeout> | null,
    };
    reads.current = current;
    const unsubscribe = subscribeInForeground(
      `notification-badges-${userId}`,
      (channel, isCurrent) => {
        // One badge read per burst, even when each entry also emits a read receipt.
        const scheduleRead = (delayMs: number) => {
          if (!isCurrent() || current.timer !== null) return;
          current.timer = setTimeout(() => {
            current.timer = null;
            void refresh();
          }, delayMs);
        };
        const scheduleRefresh = () => scheduleRead(LedgerQueryConfig.realtimeRefreshDelayMs);
        scheduleRead(LedgerQueryConfig.badgeWarmupDelayMs);
        channel
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              filter: `user_id=eq.${userId}`,
              schema: "public",
              table: NotificationBadgeDatabase.entryReadStatesTable,
            },
            scheduleRefresh,
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: NotificationBadgeDatabase.ledgerEntriesTable,
            },
            scheduleRefresh,
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: NotificationBadgeDatabase.joinRequestsTable,
            },
            scheduleRefresh,
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              filter: `user_id=eq.${userId}`,
              schema: "public",
              table: NotificationBadgeDatabase.readStatesTable,
            },
            scheduleRefresh,
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") scheduleRefresh();
          });

        return () => {
          if (current.timer !== null) clearTimeout(current.timer);
          current.timer = null;
        };
      },
    );

    return () => {
      unsubscribe();
      current.controller.abort();
      reads.current = null;
    };
  }, [refresh, userId]);

  return {
    hasResolved,
    markRead,
    refresh,
    snapshot,
    syncRevision,
  };
}
