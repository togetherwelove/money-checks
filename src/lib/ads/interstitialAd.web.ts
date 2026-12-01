import type { AdInterstitialPlacementKey } from "../../constants/ads";

export function preloadInterstitialAd(): void {}

export async function showInterstitialAd(
  _placement: AdInterstitialPlacementKey,
  _options?: { waitForLoad?: boolean },
): Promise<boolean> {
  return false;
}
