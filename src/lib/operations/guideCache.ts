import { PromotionConfig as Config } from "../../constants/appPromotions";
import { appStorage } from "../appStorage";
import { type GuideRow, type Guides, resolveGuides, validGuideRows } from "./guides";
import { environment, platform, version } from "./runtime";

export type GuideCache = { revision: string; guides: Guides };
const storageKey = `${Config.cachePrefix}.guides.${environment}.${platform}.${version}`;

export function readGuideCache(): GuideCache | undefined {
  try {
    const saved = appStorage.getItem(storageKey);
    if (!saved) return;
    const { revision, savedAt, rows } = JSON.parse(saved);
    if (
      typeof revision === "string" &&
      Config.revisionPattern.test(revision) &&
      Number.isFinite(savedAt) &&
      savedAt <= Date.now() &&
      Date.now() - savedAt <= Config.guideCacheMs &&
      validGuideRows(rows)
    )
      return { revision, guides: resolveGuides(rows) };
    appStorage.removeItem(storageKey);
  } catch {
    // The app can always use its bundled guides.
  }
}

export function saveGuideCache(revision: string, rows: GuideRow[]): GuideCache {
  try {
    appStorage.setItem(storageKey, JSON.stringify({ revision, rows, savedAt: Date.now() }));
  } catch {
    // Use the same in-memory snapshot even if persistence is unavailable.
  }
  return { revision, guides: resolveGuides(rows) };
}
