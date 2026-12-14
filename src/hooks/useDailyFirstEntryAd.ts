import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { AdInterstitialPlacement } from "../constants/ads";
import {
  hasRecordedFirstEntrySave,
  recordFirstEntrySave,
} from "../lib/ads/dailyFirstEntryInterstitial";
import { showInterstitialAd } from "../lib/ads/interstitialAd";
import { logAppError } from "../lib/logAppError";
import { toIsoDate } from "../utils/calendar";

type Context = {
  userId: string;
  bookId: string | null;
  isEntryOpen: boolean;
  isFree: boolean;
  isReady: boolean;
};

type FirstSave = {
  userId: string;
  bookId: string;
  date: string;
  pending: boolean;
};

export function useDailyFirstEntryAd(context: Context) {
  const current = useRef(context);
  current.current = context;
  const firstSave = useRef<FirstSave | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Reopening a sheet can replace its dismissal callback. Never carry that ad into a new entry.
    if (context.isEntryOpen && firstSave.current) firstSave.current.pending = false;
  }, [context.isEntryOpen]);

  const canPresent = (save: FirstSave) =>
    mounted.current &&
    current.current.userId === save.userId &&
    current.current.bookId === save.bookId &&
    current.current.isFree &&
    current.current.isReady &&
    AppState.currentState === "active";

  const recordEntrySaved = () => {
    const { userId, bookId, isFree } = context;
    if (!isFree || !bookId) return;
    const date = toIsoDate(new Date());
    if (firstSave.current?.userId === userId && firstSave.current.date === date) return;

    // Use today's opportunity on the first successful save, even if no ad is available.
    const save = { userId, bookId, date, pending: false };
    firstSave.current = save;
    try {
      if (hasRecordedFirstEntrySave(userId, date)) return;
      save.pending = current.current.isEntryOpen && canPresent(save);
      recordFirstEntrySave(userId, date);
    } catch (error) {
      logAppError("AdMob", error, { step: "record_first_entry_save" });
    }
  };

  const showEntryAdAfterDismiss = () => {
    const save = firstSave.current;
    if (!save?.pending) return;
    save.pending = false;
    if (!canPresent(save) || save.date !== toIsoDate(new Date())) return;
    void showInterstitialAd(AdInterstitialPlacement.dailyFirstEntrySave).catch((error) => {
      logAppError("AdMob", error, { step: "show_first_entry_ad" });
    });
  };

  return { recordEntrySaved, showEntryAdAfterDismiss };
}
