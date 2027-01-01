import type * as Notifications from "expo-notifications";
import { PaymentCopy } from "../../constants/paymentCopy";
import { PaymentConfig } from "../../constants/paymentNotifications";

const actionOptions = { isAuthenticationRequired: true, opensAppToForeground: true };

export const withdrawalActions: Notifications.NotificationAction[] = [
  { identifier: PaymentConfig.openAction, buttonTitle: PaymentCopy.review, options: actionOptions },
];

export const paymentActions: Notifications.NotificationAction[] = [
  ...withdrawalActions,
  { identifier: PaymentConfig.saveAction, buttonTitle: PaymentCopy.save, options: actionOptions },
];

export type PaymentTap = { id: string; quick: boolean };

// The App Intent schedules an immediate local notification. Never accept a push payload as a save.
export function isPaymentAlert(request?: Notifications.NotificationRequest) {
  return Boolean(
    request?.identifier &&
      !request.trigger &&
      (request.content.categoryIdentifier === PaymentConfig.alertCategory ||
        request.content.categoryIdentifier === PaymentConfig.withdrawalCategory),
  );
}
