import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { logAppError } from "../lib/logAppError";
import {
  isPushNotificationRateLimitError,
  sendPendingJoinRequestNotification,
  sendPushNotificationToBookMembers,
  sendPushNotificationToUsers,
} from "../lib/notifications/pushNotificationDispatch";
import {
  type NotificationPermissionState,
  readPushNotificationPermission,
  registerNotificationActionCategories,
  requestPushNotificationPermission,
  syncPushRegistration,
} from "../lib/notifications/pushNotifications";
import {
  getExpenseTotalForPeriod,
  shouldNotifyExpenseLimit,
} from "../notifications/application/expenseThresholds";
import { NotificationDefaultThresholdPeriods } from "../notifications/config/notificationCopy";
import { PushNotificationCopy } from "../notifications/config/pushNotificationCopy";
import { createExpenseLimitExceededEvent } from "../notifications/domain/notificationEventFactories";
import type {
  NotificationEvent,
  NotificationEventType,
  NotificationThresholdKey,
  NotificationThresholdPeriod,
} from "../notifications/domain/notificationEvents";
import type { NotificationPreferenceGroup } from "../notifications/preferences/notificationPreferences";
import type { LedgerEntry } from "../types/ledger";
import type { LedgerWidgetSummary } from "../types/widget";
import { upsertEntry } from "../utils/ledgerEntries";
import { useNotificationPreferences } from "./useNotificationPreferences";

type LedgerNotificationsState = {
  isInitialPermissionCheckPending: boolean;
  isSupported: boolean;
  notifySavedEntry: (savedEntry: LedgerEntry, currentEntries: LedgerEntry[]) => Promise<void>;
  permissionLabel: string;
  permissionState: NotificationPermissionState;
  preferenceGroups: NotificationPreferenceGroup[];
  registerActionCategories: () => Promise<void>;
  requestNotifications: () => Promise<boolean>;
  sendPendingJoinRequestNotification: () => Promise<void>;
  sendPushNotificationToBookMembers: (
    bookId: string,
    event: NotificationEvent,
    excludeUserIds: string[],
    widget?: { monthKey: string; summary: LedgerWidgetSummary },
  ) => Promise<void>;
  sendPushNotificationToUsers: (
    event: NotificationEvent,
    targetUserIds: string[],
    bookId?: string,
  ) => Promise<void>;
  showNotificationSettings: boolean;
  statusMessage: string | null;
  updateThresholdEnabled: (enabled: boolean) => void;
  updatePreference: (
    eventTypes: NotificationEventType | readonly NotificationEventType[],
    enabled: boolean,
  ) => void;
  updateThresholdPeriod: (period: NotificationThresholdPeriod) => void;
  updateThresholdValue: (key: NotificationThresholdKey, value: string) => void;
};

export function useLedgerNotifications(userId: string): LedgerNotificationsState {
  const [resolvedPermission, setPermission] = useState<NotificationPermissionState | null>(null);
  const permission = resolvedPermission ?? "unsupported";
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const {
    preferenceGroups,
    preferences,
    updateEventPreference,
    updateThresholdEnabled,
    updateThresholdPeriod,
    updateThresholdValue,
  } = useNotificationPreferences(userId);

  useEffect(() => {
    let isMounted = true;

    let isSyncing = false;
    const refreshRegistration = async () => {
      if (isSyncing || !isMounted) {
        return;
      }
      isSyncing = true;
      try {
        const nextPermission = await readPushNotificationPermission();
        if (!isMounted) {
          return;
        }
        setPermission(nextPermission);
        if (nextPermission === "granted") {
          await syncPushRegistration(userId);
        }
        if (isMounted) {
          setRegistrationError(null);
        }
      } catch (error) {
        logAppError("LedgerNotifications", error, { step: "sync_push_registration", userId });
        if (isMounted) {
          setRegistrationError(PushNotificationCopy.registrationFailed);
        }
      } finally {
        isSyncing = false;
      }
    };
    void refreshRegistration();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshRegistration();
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [userId]);

  const isSupported = permission !== "unsupported";

  const requestNotifications = useCallback(async () => {
    try {
      const nextPermission = await requestPushNotificationPermission(userId);
      setPermission(nextPermission);
      setRegistrationError(null);
      return nextPermission === "granted";
    } catch (error) {
      logAppError("LedgerNotifications", error, {
        step: "request_push_notification_permission",
        userId,
      });
      const actualPermission = await readPushNotificationPermission().catch(() => null);
      if (actualPermission) {
        setPermission(actualPermission);
      }
      setRegistrationError(PushNotificationCopy.registrationFailed);
      return false;
    }
  }, [userId]);

  const notifySavedEntry = async (savedEntry: LedgerEntry, currentEntries: LedgerEntry[]) => {
    const nextEntries = upsertEntry(currentEntries, savedEntry);

    if (savedEntry.type !== "expense") {
      return;
    }

    const thresholdKey = resolveSelectedThresholdKey(preferences.enabledThresholds);
    if (!thresholdKey) {
      return;
    }

    const thresholdAmount = preferences.thresholds[thresholdKey];
    const thresholdPeriod = NotificationDefaultThresholdPeriods[thresholdKey];

    if (
      shouldNotifyExpenseLimit({
        currentEntries,
        entryDate: savedEntry.date,
        nextEntries,
        period: thresholdPeriod,
        thresholdAmount,
      })
    ) {
      await sendPushNotificationToUsersInternal(
        createExpenseLimitExceededEvent(
          thresholdPeriod,
          getExpenseTotalForPeriod(nextEntries, savedEntry.date, thresholdPeriod),
          thresholdAmount,
          savedEntry.date,
        ),
        [userId],
      );
    }
  };

  const sendPushNotificationToBookMembersInternal = async (
    bookId: string,
    event: NotificationEvent,
    excludeUserIds: string[],
    widget?: { monthKey: string; summary: LedgerWidgetSummary },
  ) => {
    try {
      await sendPushNotificationToBookMembers(bookId, event, excludeUserIds, widget);
    } catch (error) {
      if (isPushNotificationRateLimitError(error)) {
        return;
      }

      logAppError("LedgerNotifications", {
        eventType: event.type,
        step: "send_push_notification_to_book_members",
      });
    }
  };

  const sendPushNotificationToUsersInternal = async (
    event: NotificationEvent,
    targetUserIds: string[],
    bookId?: string,
  ) => {
    try {
      await sendPushNotificationToUsers(event, targetUserIds, bookId);
    } catch (error) {
      if (isPushNotificationRateLimitError(error)) {
        return;
      }

      logAppError("LedgerNotifications", error, {
        bookId: bookId ?? null,
        eventType: event.type,
        step: "send_push_notification_to_users",
        targetUserIds,
      });
    }
  };

  const sendPendingJoinRequestNotificationInternal = async () => {
    try {
      await sendPendingJoinRequestNotification();
    } catch (error) {
      if (isPushNotificationRateLimitError(error)) {
        return;
      }

      logAppError("LedgerNotifications", error, {
        step: "send_pending_join_request_notification",
      });
    }
  };

  return {
    isInitialPermissionCheckPending: resolvedPermission === null && registrationError === null,
    isSupported,
    notifySavedEntry,
    permissionLabel: getPermissionLabel(permission),
    permissionState: permission,
    preferenceGroups,
    registerActionCategories: registerNotificationActionCategories,
    requestNotifications,
    sendPendingJoinRequestNotification: sendPendingJoinRequestNotificationInternal,
    sendPushNotificationToBookMembers: sendPushNotificationToBookMembersInternal,
    sendPushNotificationToUsers: sendPushNotificationToUsersInternal,
    showNotificationSettings: permission !== "unsupported",
    statusMessage: registrationError ?? getStatusMessage(permission),
    updateThresholdEnabled,
    updatePreference: updateEventPreference,
    updateThresholdPeriod,
    updateThresholdValue,
  };
}

function resolveSelectedThresholdKey(
  enabledThresholds: Record<NotificationThresholdKey, boolean>,
): NotificationThresholdKey | null {
  const enabledKey = Object.keys(NotificationDefaultThresholdPeriods).find(
    (key) => enabledThresholds[key as NotificationThresholdKey],
  );

  return (enabledKey as NotificationThresholdKey | undefined) ?? null;
}

function getPermissionLabel(permission: NotificationPermissionState): string {
  if (permission === "granted") {
    return PushNotificationCopy.permissionGranted;
  }

  if (permission === "denied") {
    return PushNotificationCopy.permissionBlocked;
  }

  if (permission === "default") {
    return PushNotificationCopy.permissionPrompt;
  }

  return PushNotificationCopy.permissionUnsupported;
}

function getStatusMessage(permission: NotificationPermissionState): string | null {
  if (permission === "granted") {
    return null;
  }

  if (permission === "denied") {
    return PushNotificationCopy.permissionBlocked;
  }

  if (permission === "default") {
    return null;
  }

  return PushNotificationCopy.statusUnsupported;
}
