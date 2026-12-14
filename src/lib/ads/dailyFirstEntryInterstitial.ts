import { appStorage } from "../appStorage";

// Reuse the previous daily marker so an upgrade cannot show a second ad today.
const DAILY_FIRST_ENTRY_SAVE_INTERSTITIAL_STORAGE_KEY_PREFIX =
  "money-checks.ads.daily-first-entry-save.completed.v3";

export function hasRecordedFirstEntrySave(userId: string, todayKey: string) {
  return appStorage.getItem(createDailyFirstEntrySaveInterstitialKey(userId)) === todayKey;
}

export function recordFirstEntrySave(userId: string, todayKey: string) {
  appStorage.setItem(createDailyFirstEntrySaveInterstitialKey(userId), todayKey);
}

function createDailyFirstEntrySaveInterstitialKey(userId: string) {
  return `${DAILY_FIRST_ENTRY_SAVE_INTERSTITIAL_STORAGE_KEY_PREFIX}.${userId}`;
}
