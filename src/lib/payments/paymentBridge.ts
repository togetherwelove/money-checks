import { AppState, Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import {
  paymentAppAliases,
  PaymentConfig,
  paymentShortcutURL,
} from "../../constants/paymentNotifications";
import { paymentNoticeRules } from "../../constants/paymentBanks";
import { appStorage } from "../appStorage";
import {
  type PaymentLink,
  type PaymentReceiver,
  newPaymentLink,
  readPaymentLink,
  prunePayments,
  receivePayment,
  storePaymentLink,
} from "./paymentInbox";

type PaymentSetup = Pick<PaymentReceiver, "readPayment" | "forgetPayment"> & {
  readonly supportsBankTransfers?: boolean;
  configurePayments(token: string, sources: Record<string, string>): void;
  configurePaymentRules?(
    token: string,
    sources: Record<string, string>,
    bankPatterns: Record<string, string>,
  ): void;
};

function installedBridge() {
  if (Platform.OS !== "ios") return null;
  const major = Number.parseInt(String(Platform.Version), 10);
  if (!Number.isFinite(major) || major < PaymentConfig.minimumIOS) return null;
  // Earlier binaries can still receive compatible JS changes. Do not load native views there.
  const { requireOptionalNativeModule } = require("expo") as typeof import("expo");
  const setup = requireOptionalNativeModule<PaymentSetup>(PaymentConfig.nativeModule);
  if (!setup?.configurePayments) return null;
  const intents = require("expo-app-intents") as typeof import("expo-app-intents");
  if (!intents.isAvailable()) return null;
  const receiver: PaymentReceiver = {
    readPayment: (token, id) => setup.readPayment(token, id),
    forgetPayment: (id) => setup.forgetPayment(id),
    removePendingInvocationAsync: intents.removePendingInvocationAsync,
  };
  const alerts = require("expo-notifications") as typeof import("expo-notifications");
  const rules = paymentNoticeRules(setup.supportsBankTransfers);
  const configure = (token: string) => {
    if (setup.configurePaymentRules) setup.configurePaymentRules(token, paymentAppAliases, rules);
    else setup.configurePayments(token, paymentAppAliases);
  };
  return { setup, intents, receiver, alerts, configure };
}

const bridge = installedBridge();
export const paymentAuthoring = Boolean(
  bridge &&
    !paymentShortcutURL &&
    ((typeof __DEV__ !== "undefined" && __DEV__) ||
      process.env.EXPO_PUBLIC_PAYMENT_SHORTCUT_AUTHORING === "1"),
);
export const supportsPayments = Boolean(bridge && (paymentShortcutURL || paymentAuthoring));

export function clearPaymentConnection() {
  if (!bridge) return;
  bridge.setup.configurePayments("", {});
  storePaymentLink(appStorage, null);
}

export function bindPaymentConnection(userId: string, bookId: string) {
  if (!bridge || !supportsPayments || !userId || !bookId) return null;
  const previous = readPaymentLink(appStorage);
  if (previous && (previous.userId !== userId || previous.bookId !== bookId)) return null;
  const link =
    previous?.userId === userId && previous.bookId === bookId
      ? previous
      : newPaymentLink(userId, bookId, randomUUID());
  storePaymentLink(appStorage, link);
  bridge.configure(link.token);
  return link;
}

export function consumePayment(token: string, id: string) {
  const link = readPaymentLink(appStorage);
  if (!link || token !== link.token) return null;
  const next = { ...link, pending: link.pending.filter((item) => item.id !== id) };
  storePaymentLink(appStorage, next);
  void bridge?.alerts.dismissNotificationAsync(id).catch(() => undefined);
  return next;
}

export function observePayments(
  userId: string,
  onChange: (link: PaymentLink | null, failed: boolean) => void,
) {
  if (!bridge) return;
  const { intents, receiver, setup, configure } = bridge;
  let disposed = false;
  let running = false;
  let requested = false;

  // A cold launch, a live event and unlocking can all race. Read the durable queue once per pass.
  async function refresh() {
    requested = true;
    if (running || disposed) return;
    running = true;
    try {
      while (requested && !disposed) {
        requested = false;
        let failed = false;
        const before = readPaymentLink(appStorage);
        if (before && before.userId !== userId) clearPaymentConnection();
        else if (before) configure(before.token);
        else setup.configurePayments("", {});
        const events = await intents.getPendingInvocationsAsync();
        for (const event of events) {
          if (disposed) return;
          try {
            await receivePayment(event, receiver, appStorage, Date.now());
          } catch {
            // Do not log notification text. Failed deliveries remain available for retry.
            failed = true;
          }
        }
        if (disposed) return;
        const stored = readPaymentLink(appStorage);
        const link = stored && prunePayments(stored, Date.now());
        if (link !== stored) storePaymentLink(appStorage, link);
        // An alert tap during this pass needs the next queue snapshot, not this stale one.
        if (!requested) onChange(link?.userId === userId ? link : null, failed);
      }
    } catch {
      if (!disposed) onChange(null, true);
    } finally {
      running = false;
    }
  }

  const live = intents.addAppIntentListener((event) => {
    if (event.name === PaymentConfig.action) void refresh();
  });
  const status = AppState.addEventListener("change", (state) => {
    if (state === "active") void refresh();
  });
  void refresh();
  return {
    refresh,
    dispose() {
      disposed = true;
      live.remove();
      status.remove();
    },
  };
}
