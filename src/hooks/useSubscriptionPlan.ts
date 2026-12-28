import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  type SubscriptionBilling,
  SubscriptionConfig,
  SubscriptionTiers,
  type SubscriptionTier,
} from "../constants/subscription";
import { logAppError } from "../lib/logAppError";
import { runStartupCheck } from "../lib/startupCheck";
import {
  addSubscriptionTierListener,
  configureSubscriptionClient,
  loadSubscriptionSnapshot,
  purchasePlusPackage,
  restoreSubscriptionPurchases,
  type SubscriptionSnapshot,
} from "../lib/subscription/subscriptionClient";
import { syncRevenueCatSubscriptionTier } from "../lib/subscription/syncRevenueCatSubscription";

type Plan = {
  userId: string;
  currentTier: SubscriptionTier;
  billing: SubscriptionBilling;
  hasAvailablePlusPackage: boolean;
  plusPriceLabel: string | null;
};

export function useSubscriptionPlan(userId: string) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const pending = useRef<AbortController | null>(null);
  const nextRefreshAt = useRef(0);
  const storeAction = useRef(false);
  const account = useRef(userId);
  account.current = userId;
  const refresh = useCallback(
    async (snapshot?: SubscriptionSnapshot, requireVerified = false): Promise<SubscriptionTier> => {
      if (account.current !== userId) throw new Error("Account changed");
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const { signal } = controller;
      const failed = (step: string) => (error: unknown) => {
        if (!signal.aborted) logAppError("SubscriptionPlan", error, { step, userId });
        return null;
      };
      // These lookups are independent. A store outage must not skip the account grant.
      const [store, server] = await Promise.all([
        snapshot ??
          runStartupCheck(async () => {
            await configureSubscriptionClient(userId);
            return loadSubscriptionSnapshot();
          }, signal).catch(failed("load_subscription_plan")),
        runStartupCheck(syncRevenueCatSubscriptionTier, signal).catch(
          failed("sync_revenuecat_subscription_tier"),
        ),
      ]);
      const currentTier = server?.tier ?? store?.tier ?? SubscriptionTiers.free;
      if (signal.aborted || account.current !== userId) {
        if (requireVerified) throw new Error("Subscription check cancelled");
        return currentTier;
      }
      pending.current = null;
      nextRefreshAt.current =
        server && store ? Date.now() + SubscriptionConfig.foregroundRefreshIntervalMs : 0;
      const plus = currentTier === SubscriptionTiers.plus;
      const unverified = !server && !plus;
      const billing: SubscriptionBilling = unverified
        ? "unverified"
        : !plus
          ? "none"
          : server?.permanent
            ? "permanent"
            : store?.tier === SubscriptionTiers.plus
              ? store.billing
              : "account";
      setPlan((previous) => {
        if (
          unverified &&
          previous?.userId === userId &&
          previous.currentTier === SubscriptionTiers.plus
        ) {
          return {
            ...previous,
            billing: previous.billing === "permanent" ? "permanent" : "account",
          };
        }
        return {
          userId,
          currentTier,
          billing,
          hasAvailablePlusPackage: !!store?.hasAvailablePlusPackage,
          plusPriceLabel: store?.plusPriceLabel ?? null,
        };
      });
      if (requireVerified && unverified) throw new Error("Unable to confirm subscription status");
      return currentTier;
    },
    [userId],
  );

  useEffect(() => {
    let active = true;
    let ready = false;
    void refresh().then(() => {
      ready = true;
    });
    const removeListener = addSubscriptionTierListener((snapshot) => {
      if (active && ready && !storeAction.current) void refresh(snapshot);
    });
    const subscription = AppState.addEventListener("change", (next) => {
      if (
        active &&
        ready &&
        !storeAction.current &&
        !pending.current &&
        next === "active" &&
        Date.now() >= nextRefreshAt.current
      )
        void refresh();
    });
    return () => {
      active = false;
      pending.current?.abort();
      subscription.remove();
      removeListener();
    };
  }, [refresh]);

  // A store action can also emit a listener event and a foreground transition.
  // Verify the final receipt once so an intermediate free snapshot cannot cancel it.
  async function verifyAction(action: () => Promise<SubscriptionSnapshot>) {
    if (storeAction.current || account.current !== userId)
      throw new Error("Subscription unavailable");
    storeAction.current = true;
    try {
      await configureSubscriptionClient(userId);
      return await refresh(await action(), true);
    } finally {
      storeAction.current = false;
    }
  }

  const current = plan?.userId === userId ? plan : null;
  const currentTier = current?.currentTier ?? SubscriptionTiers.free;
  return {
    currentTier,
    hasAvailablePlusPackage: !!current?.hasAvailablePlusPackage,
    isLoading: !current,
    isPlusActive: currentTier === SubscriptionTiers.plus,
    billing: current?.billing ?? ("unverified" as SubscriptionBilling),
    plusPriceLabel: current?.plusPriceLabel ?? null,
    retry: () => {
      void refresh();
    },
    purchasePlus: () => verifyAction(purchasePlusPackage),
    restorePurchases: () => verifyAction(restoreSubscriptionPurchases),
  };
}
