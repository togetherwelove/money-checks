import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { NotificationBadgeScopes } from "../constants/notificationBadges";
import { PaymentConfig } from "../constants/paymentNotifications";
import { isPaymentAlert, type PaymentTap } from "../lib/payments/paymentAlerts";
import { logAppError } from "../lib/logAppError";
import { resolveEntryNotificationReadTarget } from "../lib/notifications/entryNotificationReads";
import { resolveNotificationActionRoute } from "../lib/notifications/notificationActions";
import {
  canMarkNotificationBadgeScopeRead,
  resolveBookNotificationBadgeCount,
} from "../lib/notifications/notificationBadges";
import type { LedgerAppScreen } from "../types/app";
import type { LedgerScreenState } from "./ledgerScreenState/types";
import type { useEntryNotificationReads } from "./useEntryNotificationReads";
import type { useLedgerNotifications } from "./useLedgerNotifications";
import type { useNotificationBadges } from "./useNotificationBadges";

type Options = {
  visibleScreen: LedgerAppScreen | null;
  ledgerState: Pick<LedgerScreenState, "activeBook">;
  notificationBadges: ReturnType<typeof useNotificationBadges>;
  notifications: Pick<ReturnType<typeof useLedgerNotifications>, "registerActionCategories">;
  markEntryNotificationsRead: ReturnType<typeof useEntryNotificationReads>;
  userId: string;
  navigateToStackScreen: (screen: Exclude<LedgerAppScreen, "calendar" | "entry">) => void;
  returnToCalendarRoot: () => void;
  onPaymentTap: (tap: PaymentTap) => void;
};

export function useAppNotificationRouting({
  visibleScreen,
  ledgerState,
  notificationBadges,
  notifications,
  markEntryNotificationsRead,
  userId,
  navigateToStackScreen,
  returnToCalendarRoot,
  onPaymentTap,
}: Options) {
  const lastPayment = useRef<string | null>(null);
  const lastLedgerTap = useRef<string | null>(null);
  const canOpenNotification = visibleScreen !== null;
  const lastReadNotificationBadgeScreenKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!notificationBadges.hasResolved) {
      return;
    }

    void Notifications.setBadgeCountAsync(notificationBadges.snapshot.totalUnreadCount).catch(
      (error) => {
        logAppError("App", error, {
          step: "set_notification_badge_count",
        });
      },
    );
  }, [
    notificationBadges.hasResolved,
    notificationBadges.snapshot.totalUnreadCount,
    notificationBadges.syncRevision,
  ]);

  useEffect(() => {
    const activeBook = ledgerState.activeBook;
    const targetScope =
      visibleScreen === "share"
        ? NotificationBadgeScopes.joinRequests
        : visibleScreen === "all-entries"
          ? NotificationBadgeScopes.ledgerEntries
          : null;
    const canMarkRead =
      activeBook &&
      targetScope &&
      canMarkNotificationBadgeScopeRead(targetScope, activeBook.ownerId === userId);
    if (!activeBook || !targetScope || !canMarkRead) {
      lastReadNotificationBadgeScreenKeyRef.current = null;
      return;
    }

    const activeBookId = activeBook.id;
    const unreadCount = resolveBookNotificationBadgeCount(
      notificationBadges.snapshot,
      activeBookId,
      targetScope,
    );
    const screenKey = `${activeBookId}:${targetScope}`;
    if (lastReadNotificationBadgeScreenKeyRef.current === screenKey && unreadCount === 0) {
      return;
    }

    lastReadNotificationBadgeScreenKeyRef.current = screenKey;
    void notificationBadges.markRead(activeBookId, targetScope).then((didMarkRead) => {
      if (!didMarkRead && lastReadNotificationBadgeScreenKeyRef.current === screenKey) {
        lastReadNotificationBadgeScreenKeyRef.current = null;
      }
    });
  }, [
    visibleScreen,
    ledgerState.activeBook?.id,
    ledgerState.activeBook?.ownerId,
    notificationBadges.markRead,
    notificationBadges.snapshot,
    userId,
  ]);

  useEffect(() => {
    void notifications.registerActionCategories().catch((error) => {
      logAppError("App", error, {
        step: "register_notification_action_categories",
      });
    });
  }, [notifications.registerActionCategories]);

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      if (!isPaymentAlert(notification?.request)) void notificationBadges.refresh();
    });
    return () => subscription.remove();
  }, [notificationBadges.refresh]);

  useEffect(() => {
    // Expo retains the tap until cleared. Wait for an active, mounted navigation screen.
    if (!canOpenNotification) return;

    const clearLastNotificationResponse = () => {
      try {
        Notifications.clearLastNotificationResponse();
      } catch (error) {
        logAppError("App", error, {
          step: "clear_last_notification_response",
        });
      }
    };

    const handleNotificationResponse = (response: Notifications.NotificationResponse) => {
      const { request } = response.notification;
      clearLastNotificationResponse();
      if (isPaymentAlert(request)) {
        const action = response.actionIdentifier;
        const quick =
          action === PaymentConfig.saveAction &&
          request.content.categoryIdentifier === PaymentConfig.alertCategory;
        if (
          !quick &&
          action !== Notifications.DEFAULT_ACTION_IDENTIFIER &&
          action !== PaymentConfig.openAction
        )
          return;
        // Cold-start replay and the live listener may deliver the same response.
        if (lastPayment.current === request.identifier) return;
        lastPayment.current = request.identifier;
        onPaymentTap({ id: request.identifier, quick });
        return;
      }
      const tap = `${request.identifier}:${response.notification.date}`;
      if (lastLedgerTap.current === tap) return;
      lastLedgerTap.current = tap;
      const data = request.content.data;
      const readTarget = resolveEntryNotificationReadTarget(data);
      if (readTarget) {
        void markEntryNotificationsRead(readTarget.bookId, [readTarget.entryId]);
      } else {
        void notificationBadges.refresh();
      }
      const targetScreen = resolveNotificationActionRoute(response.actionIdentifier, data);

      if (targetScreen === "calendar") {
        returnToCalendarRoot();
        return;
      }

      navigateToStackScreen(targetScreen);
    };

    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse,
    );

    try {
      const response = Notifications.getLastNotificationResponse();
      if (response) handleNotificationResponse(response);
    } catch (error) {
      logAppError("App", error, { step: "get_last_notification_response" });
    }
    return () => responseSubscription.remove();
  }, [
    canOpenNotification,
    markEntryNotificationsRead,
    navigateToStackScreen,
    notificationBadges.refresh,
    onPaymentTap,
    returnToCalendarRoot,
  ]);
}
