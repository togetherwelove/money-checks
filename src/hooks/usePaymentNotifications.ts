import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { PaymentCopy as Copy } from "../constants/paymentCopy";
import {
  PaymentConfig,
  paymentShortcutURL,
  type PaymentSource,
} from "../constants/paymentNotifications";
import { showNativeToast } from "../lib/nativeToast";
import { appStorage } from "../lib/appStorage";
import { openExternalLink } from "../lib/openExternalLink";
import type { NotificationPermissionState } from "../lib/notifications/pushNotifications";
import type { PaymentTap } from "../lib/payments/paymentAlerts";
import {
  bindPaymentConnection,
  clearPaymentConnection,
  consumePayment,
  observePayments,
  paymentAuthoring,
  supportsPayments,
} from "../lib/payments/paymentBridge";
import { registerPayment, type PaymentRegistration } from "../lib/payments/registerPayment";
import { type PaymentLink, setPaymentAssetRule } from "../lib/payments/paymentInbox";
import type { PaymentAssetSettings } from "../types/paymentAsset";
import type { LedgerBook } from "../types/ledgerBook";

type Options = PaymentRegistration & {
  book: LedgerBook | null | undefined;
  canAdd: boolean;
  ready: boolean;
  permissionState: NotificationPermissionState;
  requestNotifications: () => Promise<boolean>;
};

export function usePaymentNotifications(options: Options) {
  const { userId, book, canAdd, ready } = options;
  const [stored, setStored] = useState<PaymentLink | null>(null);
  const [failed, setFailed] = useState(false);
  const observer = useRef<ReturnType<typeof observePayments>>(undefined);
  const requested = useRef<PaymentTap | null>(null);
  const [resolved, setResolved] = useState<PaymentTap | null>(null);
  const handling = useRef(false);
  const verification = useRef<AbortController | null>(null);
  const link = stored?.userId === userId ? stored : null;
  const active = link && link.bookId === book?.id ? link : null;
  const current = useRef({ options, link });
  current.current = { options, link };

  useEffect(() => {
    observer.current = observePayments(userId, (next, error) => {
      if (next || !error) setStored(next);
      setFailed(error);
      // A tap can launch JS before Expo has delivered the invocation to this hook.
      if (requested.current && AppState.currentState === "active") {
        setResolved(requested.current);
      }
    });
    return () => {
      requested.current = null;
      verification.current?.abort();
      observer.current?.dispose();
      observer.current = undefined;
    };
  }, [userId]);

  const retry = useCallback(() => observer.current?.refresh(), []);
  const onPaymentTap = useCallback(
    (tap: PaymentTap) => {
      if (handling.current) {
        showNativeToast(Copy.busy);
        return;
      }
      requested.current = tap;
      void retry();
    },
    [retry],
  );

  useEffect(() => {
    if (!resolved || requested.current !== resolved || !ready || AppState.currentState !== "active")
      return;
    requested.current = null;
    const subscription = observer.current;
    const item = active?.pending.find((candidate) => candidate.id === resolved.id);
    if (!subscription || !active || !canAdd || !item) {
      showNativeToast(
        failed
          ? Copy.failed
          : link && !active
            ? Copy.wrongBook
            : !canAdd
              ? Copy.noBook
              : active?.lastUnsupported
                ? Copy.unreadable
                : Copy.missing,
      );
      return;
    }
    const context = () => {
      const { options, link } = current.current;
      if (
        observer.current !== subscription ||
        link?.token !== active.token ||
        options.userId !== active.userId ||
        options.book?.id !== active.bookId ||
        !options.ready ||
        !options.canAdd ||
        AppState.currentState !== "active" ||
        item.receivedAt <= Date.now() - PaymentConfig.lifetime
      )
        return;
      return { ...options, assetRules: link.assetRules };
    };
    handling.current = true;
    const controller = new AbortController();
    verification.current = controller;
    void registerPayment(item, active.bookId, resolved.quick, context, controller.signal)
      .then((handled) => {
        if (
          handled &&
          observer.current === subscription &&
          current.current.link?.token === active.token
        ) {
          setStored(consumePayment(active.token, item.id));
        }
      })
      .catch(() => {
        if (observer.current === subscription) setFailed(true);
      })
      .finally(() => {
        verification.current = null;
        handling.current = false;
      });
  }, [resolved, active, ready, link, canAdd, failed]);

  const recent = useMemo(() => {
    const open: Partial<Record<PaymentSource, () => void>> = {};
    for (const item of active?.pending ?? []) {
      if (
        item.receivedAt === active?.lastReceived[item.source] &&
        item.receivedAt !== active.lastExcluded?.[item.source]
      ) {
        open[item.source] = () => onPaymentTap({ id: item.id, quick: false });
      }
    }
    return open;
  }, [active, onPaymentTap]);

  const connect = async () => {
    if (!book || !canAdd || link) return;
    try {
      const next = bindPaymentConnection(userId, book.id);
      if (!next) {
        await retry();
        return;
      }
      setStored(next);
      setFailed(false);
      await openExternalLink(paymentShortcutURL ?? PaymentConfig.shortcutApp, Copy.openFailed);
    } catch {
      setFailed(true);
    }
  };

  const disconnect = () => {
    if (!observer.current || current.current.link?.token !== link?.token) return;
    try {
      requested.current = null;
      verification.current?.abort();
      clearPaymentConnection();
      setStored(null);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const assets: PaymentAssetSettings | undefined =
    active && canAdd
      ? {
          userId,
          bookId: active.bookId,
          rules: active.assetRules,
          change: (source, type, choice) => {
            const latest = current.current;
            if (
              !observer.current ||
              latest.link?.token !== active.token ||
              !latest.options.canAdd ||
              latest.options.book?.id !== active.bookId ||
              latest.options.userId !== active.userId
            )
              return false;
            try {
              const next = setPaymentAssetRule(appStorage, active, source, type, choice);
              if (!next) return false;
              setStored(next);
              return true;
            } catch {
              return false;
            }
          },
        }
      : undefined;

  return {
    assets,
    visible: supportsPayments || Boolean(link),
    authoring: paymentAuthoring,
    enabled: Boolean(link),
    wrongBook: Boolean(link && !active),
    bookName: canAdd ? book?.name : undefined,
    lastReceived: active?.lastReceived,
    lastUnsupported: active?.lastUnsupported,
    lastExcluded: active?.lastExcluded,
    recent,
    canReopen: Object.keys(recent).length > 0,
    onPaymentTap,
    permissionState: options.permissionState,
    requestNotifications: options.requestNotifications,
    failed,
    connect,
    retry,
    disconnect,
  };
}

export type PaymentNotificationSettings = ReturnType<typeof usePaymentNotifications>;
