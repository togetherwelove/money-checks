export function preloadRewardedInterstitialAd(): void {}

export function isRewardedInterstitialAdReady(): boolean {
  return false;
}

export async function waitForRewardedInterstitialAdReady(): Promise<boolean> {
  return false;
}

export async function showRewardedInterstitialAd() {
  return { didClose: false, didEarnReward: false, didOpen: false };
}
