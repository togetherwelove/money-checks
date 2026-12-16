import { RevenueCatConfig, RevenueCatConfigurationErrors } from "../../constants/subscription";
import { appPlatform } from "../appPlatform";

export function getRevenueCatPublicApiKey(): string {
  if (RevenueCatConfig.useTestStore) {
    const testKey = RevenueCatConfig.testPublicApiKey.trim();
    if (testKey && !testKey.startsWith(RevenueCatConfig.testKeyPrefix)) {
      throw new Error(RevenueCatConfigurationErrors.invalidTestKey);
    }
    return testKey;
  }

  const isAndroid = appPlatform.os === "android";
  if (!isAndroid && !appPlatform.isIOS) return "";

  const storeKey = isAndroid
    ? RevenueCatConfig.androidPublicApiKey.trim()
    : RevenueCatConfig.iosPublicApiKey.trim() || RevenueCatConfig.publicApiKey.trim();
  if (storeKey.startsWith(RevenueCatConfig.testKeyPrefix)) {
    throw new Error(RevenueCatConfigurationErrors.testKeyInProduction);
  }
  const prefix = isAndroid ? RevenueCatConfig.androidKeyPrefix : RevenueCatConfig.iosKeyPrefix;
  if (storeKey && !storeKey.startsWith(prefix)) {
    throw new Error(RevenueCatConfigurationErrors.wrongStoreKey);
  }
  return storeKey;
}
