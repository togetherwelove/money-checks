import { useEffect, useState } from "react";
import { Alert, AppState } from "react-native";

import { DailyFirstEntryAdNotice as Notice } from "../constants/entryRegistration";
import { appStorage } from "../lib/appStorage";
import { scheduleIdleTask } from "../lib/idleScheduler";
import { logAppError } from "../lib/logAppError";

type Options = {
  userId: string;
  isFree: boolean;
  ready: boolean;
};

export function useDailyFirstEntryAdNotice({ userId, isFree, ready }: Options) {
  const [settledUserId, setSettledUserId] = useState<string | null>(null);
  const [isShowing, setIsShowing] = useState(false);
  const pending = isFree && settledUserId !== userId;

  useEffect(() => {
    if (!pending || !ready || isShowing) return;
    const key = `${Notice.storageKeyPrefix}.${userId}`;
    try {
      if (appStorage.getItem(key) === "true") {
        setSettledUserId(userId);
        return;
      }
    } catch (error) {
      logAppError("AdMob", error, { step: "read_entry_ad_notice" });
    }

    let confirmed = false;
    const confirm = () => {
      if (confirmed) return;
      confirmed = true;
      try {
        appStorage.setItem(key, "true");
      } catch (error) {
        logAppError("AdMob", error, { step: "save_entry_ad_notice" });
      }
      setSettledUserId(userId);
      setIsShowing(false);
    };

    let task: ReturnType<typeof scheduleIdleTask> | undefined;
    const scheduleNotice = () => {
      task?.cancel();
      if (AppState.currentState !== "active") return;
      task = scheduleIdleTask(() => {
        if (AppState.currentState !== "active") return;
        try {
          setIsShowing(true);
          Alert.alert(
            Notice.title,
            Notice.message,
            [{ text: Notice.confirmAction, onPress: confirm }],
            { cancelable: true, onDismiss: confirm },
          );
        } catch (error) {
          logAppError("AdMob", error, { step: "show_entry_ad_notice" });
          setIsShowing(false);
          setSettledUserId(userId);
        }
      });
    };
    const subscription = AppState.addEventListener("change", scheduleNotice);
    scheduleNotice();
    return () => {
      task?.cancel();
      subscription.remove();
    };
  }, [isShowing, pending, ready, userId]);

  return pending;
}
