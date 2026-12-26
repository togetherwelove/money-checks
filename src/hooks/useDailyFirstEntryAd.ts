import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { AdInterstitialPlacement, type AdInterstitialPlacementKey } from "../constants/ads";
import {
  hasRecordedFirstEntrySave,
  recordFirstEntrySave,
} from "../lib/ads/dailyFirstEntryInterstitial";
import { logAppError } from "../lib/logAppError";
import { toIsoDate } from "../utils/calendar";

type Context = {
  userId: string;
  bookId: string | null;
  isEntryOpen: boolean;
  isFree: boolean;
  isReady: boolean;
  presentAd: (placement: AdInterstitialPlacementKey) => Promise<void>;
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

    // Count the save even when an ad is unavailable. Never retry on a later entry.
    const save = { userId, bookId, date, pending: false };
    firstSave.current = save;
    if (hasRecordedFirstEntrySave(userId, date)) return;
    recordFirstEntrySave(userId, date);
    save.pending = current.current.isEntryOpen && canPresent(save);
  };

  const showEntryAdAfterDismiss = async () => {
    const save = firstSave.current;
    if (!save?.pending) return;
    save.pending = false;
    try {
      if (!canPresent(save) || save.date !== toIsoDate(new Date())) return;
      await current.current.presentAd(AdInterstitialPlacement.dailyFirstEntrySave);
    } catch (error) {
      logAppError("AdMob", error, { step: "show_first_entry_ad" });
    }
  };

  return { recordEntrySaved, showEntryAdAfterDismiss };
}
