import { useCallback, useLayoutEffect, useRef } from "react";
import {
  AdInterstitialPlacement,
  type AdInterstitialPlacementKey,
  type AdPolicies,
} from "../constants/ads";
import { showInterstitialAd } from "../lib/ads/interstitialAd";
import { canPresentAd, markAdShown } from "../lib/operations/adRules";
import { logAppError } from "../lib/logAppError";
import { useAppAds } from "./useAppAds";

const interstitials = Object.values(AdInterstitialPlacement);

export function useManagedAds(free: boolean, loading: boolean, policies?: AdPolicies) {
  const available = free && !loading ? policies : undefined;
  const ads = useAppAds(
    !!available && Object.keys(available).length > 0,
    loading || !policies,
    interstitials.some((placement) => !!available?.[placement]),
  );
  const active = ads.showsAdMobAds ? available : undefined;
  const current = useRef(active);
  useLayoutEffect(() => {
    current.current = active;
    return () => {
      current.current = undefined;
    };
  }, [active]);

  const presentAd = useCallback(async (placement: AdInterstitialPlacementKey) => {
    const canDisplay = () => canPresentAd(placement, current.current?.[placement]);
    if (!canDisplay()) return;
    try {
      const shown = await showInterstitialAd(placement, {
        waitForLoad: placement === AdInterstitialPlacement.shareCodeCopy,
        canDisplay,
      });
      if (shown) markAdShown(placement);
    } catch (error) {
      logAppError("AdMob", error, { placement, step: "show_interstitial_ad" });
    }
  }, []);

  return { ...ads, available, active, presentAd };
}
