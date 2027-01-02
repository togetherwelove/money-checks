import {
  type AppPromotions,
  type Audience,
  type Campaign,
  ChatGptLaunchCampaign,
  PromotionConfig as Config,
  PromotionPlacements,
} from "../constants/appPromotions";

function displayText(value: unknown, limit: number) {
  if (typeof value !== "string" || [...value].length > limit) return undefined;
  return value.trim() || undefined;
}

function timestamp(value: unknown) {
  if (value === null) return null;
  return typeof value === "string" ? Date.parse(value) : Number.NaN;
}

function isNewer(latest: string, installed: string) {
  if (!Config.releasePattern.test(latest) || !Config.releasePattern.test(installed)) return false;
  const current = installed.split(".").map(Number);
  const difference = latest.split(".").map((part, index) => Number(part) - current[index]);
  return (difference.find((value) => value !== 0) ?? 0) > 0;
}

// SQL orders by priority, platform specificity and audience. Keep that order when filtering.
export function parseCampaigns(rows: unknown, version: string, now = Date.now()): Campaign[] {
  const result: Campaign[] = [];
  if (!Array.isArray(rows)) return result;
  for (const row of rows) {
    if (row?.enabled !== true) continue;
    const placement = PromotionPlacements.find((name) => name === row.placement);
    const startsAt = timestamp(row.starts_at);
    const endsAt = timestamp(row.ends_at);
    if (
      !placement ||
      (placement === "launch_popup" &&
        row.campaign_id === ChatGptLaunchCampaign.id &&
        isNewer(version, ChatGptLaunchCampaign.lastVersion)) ||
      (startsAt !== null && !(startsAt <= now)) ||
      (endsAt !== null && !(now < endsAt))
    )
      continue;
    const title = displayText(row.title, Config.maxTitle);
    const description = displayText(row.description, Config.maxDescription);
    const latestVersion = displayText(row.latest_version, Config.maxDetail);
    if (
      !title ||
      !description ||
      typeof row.campaign_id !== "string" ||
      !Config.campaignPattern.test(row.campaign_id) ||
      !["all", "guest", "free", "plus"].includes(row.audience) ||
      !["always", "daily", "once"].includes(row.frequency) ||
      (row.max_views !== null && (!Number.isSafeInteger(row.max_views) || row.max_views < 1)) ||
      (placement === "update_prompt" && (!latestVersion || !isNewer(latestVersion, version)))
    )
      continue;
    result.push({
      placement,
      title,
      description,
      endsAt,
      campaignId: row.campaign_id,
      audience: row.audience,
      frequency: row.frequency,
      maxViews: row.max_views,
      hideIfConnected: row.hide_if_connected === true,
      latestVersion,
      example: displayText(row.example, Config.maxDetail),
      path: displayText(row.path, Config.maxDetail),
    });
  }
  return result;
}

export function selectPromotions(
  campaigns: Campaign[],
  audience: Audience | undefined,
  excludeConnected: boolean,
  eligible: (campaign: Campaign) => boolean,
): AppPromotions {
  const result: AppPromotions = {};
  for (const item of campaigns) {
    if (result[item.placement] || (item.audience !== "all" && item.audience !== audience)) continue;
    if (item.hideIfConnected && excludeConnected) continue;
    if (eligible(item)) result[item.placement] = item;
  }
  return result;
}
