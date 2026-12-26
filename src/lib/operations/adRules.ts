import {
  AdPlacements,
  type AdPolicies,
  type AdPolicy,
  type AdPlacement,
} from "../../constants/ads";
import { appStorage } from "../appStorage";
import { environment } from "./runtime";

export function parseAdPolicies(rows: unknown): AdPolicies {
  const ads: AdPolicies = {};
  if (!Array.isArray(rows)) return ads;
  for (const row of rows) {
    const key = AdPlacements.find((slot) => slot === row?.placement);
    if (
      !key ||
      row.enabled !== true ||
      !Number.isSafeInteger(row.cooldown_seconds) ||
      row.cooldown_seconds < 0 ||
      !Number.isSafeInteger(row.entry_interval) ||
      row.entry_interval < 2
    )
      continue;
    ads[key] = { cooldownMs: row.cooldown_seconds * 1000, entryInterval: row.entry_interval };
  }
  return ads;
}

const keyFor = (placement: AdPlacement) => `money-checks.ad-last-shown.${environment}.${placement}`;

export function canPresentAd(placement: AdPlacement, policy?: AdPolicy) {
  return !!policy && cooldownPassed(placement, policy.cooldownMs);
}

export function cooldownPassed(placement: AdPlacement, cooldownMs = 0) {
  if (!cooldownMs) return true;
  try {
    const last = Number(appStorage.getItem(keyFor(placement)));
    return !last || Date.now() - last >= cooldownMs;
  } catch {
    return false;
  }
}

export function markAdShown(placement: AdPlacement) {
  try {
    appStorage.setItem(keyFor(placement), String(Date.now()));
  } catch {
    // Recording an impression must never affect saving, sharing or exporting.
  }
}
