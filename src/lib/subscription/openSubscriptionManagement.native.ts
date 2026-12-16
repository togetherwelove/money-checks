import { Linking } from "react-native";
import Purchases from "react-native-purchases";

import { SubscriptionConfig, SubscriptionManagementUrls } from "../../constants/subscription";
import { appPlatform } from "../appPlatform";

function isStoreManagementUrl(url: string) {
  return Object.values(SubscriptionManagementUrls).some(
    (base) => url === base || url.startsWith(`${base}?`) || url.startsWith(`${base}/`),
  );
}

async function getSubscriptionManagementUrl(): Promise<string> {
  const { appStore, googlePlay } = SubscriptionManagementUrls;
  const fallback = appPlatform.os === "android" ? googlePlay : appStore;
  if (!(await Purchases.isConfigured().catch(() => false))) return fallback;

  const info = await Purchases.getCustomerInfo().catch(() => null);
  const url = info?.managementURL;
  if (url && isStoreManagementUrl(url)) return url;

  const store = info?.entitlements.active[SubscriptionConfig.plusEntitlementId]?.store;
  if (store === "PLAY_STORE") return googlePlay;
  if (store === "APP_STORE") return appStore;
  return fallback;
}

export async function openSubscriptionManagement(): Promise<void> {
  await Linking.openURL(await getSubscriptionManagementUrl());
}
