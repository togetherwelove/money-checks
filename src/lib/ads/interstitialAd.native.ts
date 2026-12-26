import { AdEventType, InterstitialAd, TestIds } from "react-native-google-mobile-ads";

import {
  type AdInterstitialPlacementKey,
  AdMobInterstitialConfig,
  InterstitialAdTiming,
} from "../../constants/ads";
import { logAppError, logAppWarning } from "../logAppError";
import { resolveAdMobAdUnitId } from "./adUnitId";
import { logAdMobLoadError } from "./adMobLoadError";
import { getAdRequestOptions } from "./adRequestOptions";
import { waitForInterstitialLoad } from "./waitForInterstitialLoad.native";

let interstitialAd: InterstitialAd | null = null;
let interstitialAdDisposers: Array<() => void> = [];
let isInterstitialLoaded = false;
let isInterstitialShowing = false;
let isPresentationPending = false;
let finishPresentation: ((closed: boolean) => void) | null = null;
let loadRetryTimer: ReturnType<typeof setTimeout> | null = null;
let stopped = false;

export function stopInterstitialAds() {
  stopped = true;
  clearInterstitialLoadRetry();
  if (!isInterstitialShowing && !finishPresentation) cleanupInterstitialAd();
}

export function preloadInterstitialAd() {
  stopped = false;
  if (interstitialAd) return;
  try {
    const adUnitId = resolveInterstitialAdUnitId();
    if (!adUnitId) return;
    clearInterstitialLoadRetry();
    interstitialAd = createInterstitialAd(adUnitId);
    interstitialAd.load();
  } catch (error) {
    cleanupInterstitialAd();
    logAppError("AdMob", error, { step: "preload_interstitial_ad" });
  }
}

export async function showInterstitialAd(
  placement: AdInterstitialPlacementKey,
  { waitForLoad = false, canDisplay }: { waitForLoad?: boolean; canDisplay?: () => boolean } = {},
): Promise<boolean> {
  if (isPresentationPending || isInterstitialShowing) return false;
  isPresentationPending = true;
  try {
    if (!interstitialAd) preloadInterstitialAd();
    if (waitForLoad && interstitialAd && !isInterstitialLoaded) {
      await waitForInterstitialLoad(interstitialAd);
    }
    if (stopped || (canDisplay && !canDisplay())) return false;
    if (!interstitialAd || !isInterstitialLoaded) {
      logAppWarning("AdMob", "Interstitial ad not ready", {
        isLoaded: isInterstitialLoaded,
        placement,
        step: "show_interstitial_ad",
      });
      return false;
    }
    const ad = interstitialAd;
    // Native events can arrive before show() resolves, or its promise may never settle.
    return await new Promise<boolean>((resolve, reject) => {
      const timeout = setTimeout(() => {
        // Once an ad is visible, dismissal remains under the SDK's control.
        if (isInterstitialShowing) return;
        logAppWarning("AdMob", "Interstitial ad did not open", { placement });
        scheduleInterstitialAdRebuild();
      }, InterstitialAdTiming.openTimeoutMs);
      finishPresentation = (closed) => {
        clearTimeout(timeout);
        finishPresentation = null;
        resolve(closed);
      };
      void ad.show().catch(reject);
    });
  } catch (error) {
    logAppError("AdMob", error, {
      placement,
      step: "show_interstitial_ad",
    });
    cleanupInterstitialAd();
    return false;
  } finally {
    isPresentationPending = false;
  }
}

function createInterstitialAd(adUnitId: string) {
  const nextInterstitialAd = InterstitialAd.createForAdRequest(adUnitId, getAdRequestOptions());

  const listen = nextInterstitialAd.addAdEventListener.bind(nextInterstitialAd);
  interstitialAdDisposers.push(
    listen(AdEventType.LOADED, () => {
      isInterstitialLoaded = true;
      clearInterstitialLoadRetry();
    }),
  );
  interstitialAdDisposers.push(
    listen(AdEventType.OPENED, () => {
      isInterstitialShowing = true;
    }),
  );
  interstitialAdDisposers.push(
    listen(AdEventType.CLOSED, () => {
      cleanupInterstitialAd(true);
      if (!stopped) preloadInterstitialAd();
    }),
  );
  interstitialAdDisposers.push(
    listen(AdEventType.ERROR, (error) => {
      logAdMobLoadError("AdMob", error, {
        step: "load_interstitial_ad",
        unitId: adUnitId,
      });
      scheduleInterstitialAdRebuild();
    }),
  );

  return nextInterstitialAd;
}

function cleanupInterstitialAd(closed = false) {
  finishPresentation?.(closed);
  for (const dispose of interstitialAdDisposers) {
    dispose();
  }

  interstitialAdDisposers = [];
  interstitialAd = null;
  isInterstitialLoaded = false;
  isInterstitialShowing = false;
}

function scheduleInterstitialAdRebuild() {
  cleanupInterstitialAd();

  if (stopped || loadRetryTimer) {
    return;
  }

  loadRetryTimer = setTimeout(() => {
    loadRetryTimer = null;
    preloadInterstitialAd();
  }, InterstitialAdTiming.loadRetryDelayMs);
}

function clearInterstitialLoadRetry() {
  if (!loadRetryTimer) {
    return;
  }

  clearTimeout(loadRetryTimer);
  loadRetryTimer = null;
}

function resolveInterstitialAdUnitId() {
  return resolveAdMobAdUnitId(AdMobInterstitialConfig, TestIds.INTERSTITIAL);
}
