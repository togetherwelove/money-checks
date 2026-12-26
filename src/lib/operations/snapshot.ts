import type { AdPolicies } from "../../constants/ads";
import { type Campaign, PromotionConfig as Config } from "../../constants/appPromotions";
import { parseCampaigns } from "../appPromotions";
import { supabase } from "../supabase";
import { parseAdPolicies } from "./adRules";
import { type GuideCache, saveGuideCache } from "./guideCache";
import { validGuideRows } from "./guides";
import { environment, platform, version } from "./runtime";

export type Operations = {
  revision?: string;
  cache?: GuideCache;
  campaigns: Campaign[];
  ads: AdPolicies;
  refreshAt: number;
  clockOffset: number;
};

export function offlineOperations(cache?: GuideCache): Operations {
  return { cache, campaigns: [], ads: {}, refreshAt: Date.now() + Config.retryMs, clockOffset: 0 };
}

export async function fetchOperations(
  signal: AbortSignal,
  cache?: GuideCache,
): Promise<Operations> {
  const { data, error } = await supabase
    .rpc(Config.rpc, {
      p_environment: environment,
      p_platform: platform,
      p_version: version,
      p_guides_revision: cache?.revision ?? null,
    })
    .abortSignal(signal);
  if (error) throw error;
  if (
    signal.aborted ||
    !data ||
    !Config.revisionPattern.test(data.revision) ||
    !Config.revisionPattern.test(data.guides_revision) ||
    !Number.isFinite(Date.parse(data.server_time))
  ) {
    throw new Error("Invalid app settings snapshot");
  }
  if (validGuideRows(data.guides)) cache = saveGuideCache(data.guides_revision, data.guides);
  if (!cache || cache.revision !== data.guides_revision)
    throw new Error("Missing app guide revision");

  const now = Date.now();
  const server = Date.parse(data.server_time);
  const boundary = Date.parse(data.next_change);
  const delay =
    Number.isFinite(boundary) && boundary > server
      ? Math.min(boundary - server, Config.refreshIntervalMs)
      : Config.refreshIntervalMs;
  return {
    revision: data.revision,
    cache,
    refreshAt: now + delay,
    clockOffset: server - now,
    campaigns: parseCampaigns(data.campaigns, version, server),
    ads: parseAdPolicies(data.ads),
  };
}
