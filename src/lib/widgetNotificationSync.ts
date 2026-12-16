import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";

import { logAppError } from "./logAppError";
import { isLedgerWidgetSupported, updateLedgerWidgetSummary } from "./nativeWidget";
import { parseLedgerWidgetPushPayload, readActiveLedgerWidgetBookId } from "./widgetPushPayload";

const LEDGER_WIDGET_NOTIFICATION_TASK = "moneychecks-ledger-widget-notification-sync";

type NotificationTaskBody = {
  notification?: {
    request?: {
      content?: {
        data?: Record<string, unknown>;
      };
    };
  };
};

if (isLedgerWidgetSupported && !TaskManager.isTaskDefined(LEDGER_WIDGET_NOTIFICATION_TASK)) {
  TaskManager.defineTask(LEDGER_WIDGET_NOTIFICATION_TASK, async ({ data }) => {
    await applyLedgerWidgetNotificationData(
      (data as NotificationTaskBody | undefined)?.notification?.request?.content?.data,
      "background_notification_task",
    );
  });
}

export function registerLedgerWidgetNotificationSync() {
  if (!isLedgerWidgetSupported) return;
  // Foreground subscription ownership must not depend on asynchronous task registration.
  void Notifications.registerTaskAsync(LEDGER_WIDGET_NOTIFICATION_TASK).catch(() => {
    logAppError("LedgerWidgetNotificationSync", {
      step: "register_ledger_widget_notification_sync",
    });
  });
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    void applyLedgerWidgetNotificationData(
      notification.request.content.data,
      "foreground_notification_listener",
    );
  });

  return () => {
    subscription.remove();
  };
}

async function applyLedgerWidgetNotificationData(
  data: Record<string, unknown> | null | undefined,
  step: string,
): Promise<void> {
  try {
    const payload = parseLedgerWidgetPushPayload(data);
    if (!payload || readActiveLedgerWidgetBookId() !== payload.bookId) return;
    await updateLedgerWidgetSummary(payload.summary);
  } catch {
    logAppError("LedgerWidgetNotificationSync", { step });
  }
}
