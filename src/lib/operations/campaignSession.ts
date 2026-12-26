import {
  type AppEnvironment,
  type Audience,
  type Campaign,
  PromotionConfig,
} from "../../constants/appPromotions";
import { launchNoticeStorageKey } from "../../constants/launchNotice";
import { toIsoDate } from "../../utils/calendar";
import { selectPromotions } from "../appPromotions";
import { appStorage } from "../appStorage";

export function createCampaignSession(environment: AppEnvironment) {
  const shown = new Set<string>();
  const keyFor = (item: Campaign) =>
    `${PromotionConfig.cachePrefix}.${environment}.${item.placement}.${item.campaignId}`;
  const hiddenKey = (item: Campaign) =>
    launchNoticeStorageKey(item.campaignId, environment === "preview");

  function eligible(item: Campaign) {
    try {
      if (item.placement === "launch_popup" && appStorage.getItem(hiddenKey(item)) === "true")
        return false;
      if (item.frequency === "always" && item.maxViews === null) return true;
      const key = keyFor(item);
      if (shown.has(key)) return true;
      const stored = appStorage.getItem(key);
      if (!stored) return true;
      const { count, day } = JSON.parse(stored);
      if (!Number.isSafeInteger(count) || count < 0) return false;
      return (
        item.frequency !== "once" &&
        (item.frequency !== "daily" || day !== toIsoDate(new Date())) &&
        (item.maxViews === null || count < item.maxViews)
      );
    } catch {
      return false;
    }
  }

  function record(item: Campaign) {
    const key = keyFor(item);
    if (shown.has(key)) return;
    shown.add(key);
    try {
      const stored = appStorage.getItem(key);
      const count = stored ? JSON.parse(stored).count : 0;
      appStorage.setItem(key, JSON.stringify({ day: toIsoDate(new Date()), count: count + 1 }));
    } catch {
      // Never interrupt navigation when the local preference store is unavailable.
    }
  }

  return {
    closed: false,
    launchId: undefined as string | null | undefined,
    select(campaigns: Campaign[], audience: Audience | undefined, excludeConnected: boolean) {
      const result = selectPromotions(campaigns, audience, excludeConnected, eligible);
      for (const item of Object.values(result)) {
        result[item.placement] = {
          ...item,
          hiddenKey: item.placement === "launch_popup" ? hiddenKey(item) : undefined,
          onShown:
            item.frequency === "always" && item.maxViews === null ? undefined : () => record(item),
        };
      }
      return result;
    },
  };
}

export type CampaignSession = ReturnType<typeof createCampaignSession>;
