import type { SubscriptionTier } from "../../constants/subscription";
import { getRevenueCatPublicApiKey } from "./revenueCatApiKey";
import {
  addSubscriptionTierListener as addPurchasesTierListener,
  loadSubscriptionSnapshot,
} from "./subscriptionClient.native";

export {
  configureSubscriptionClient,
  loadSubscriptionSnapshot,
  purchasePlusPackage,
  signOutSubscriptionClient,
} from "./subscriptionClient.native";

export function addSubscriptionTierListener(listener: (tier: SubscriptionTier) => void) {
  return getRevenueCatPublicApiKey() ? addPurchasesTierListener(listener) : () => {};
}

// useSubscriptionPlan refreshes the current account's entitlement on the server.
export const restoreSubscriptionPurchases = loadSubscriptionSnapshot;
