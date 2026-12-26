import { useEffect, useMemo, useState } from "react";
import { LaunchNotice } from "../components/LaunchNotice";
import type { AppPromotions } from "../constants/appPromotions";
import { LaunchNoticeCopy as Copy, launchNoticeStorageKey } from "../constants/launchNotice";
import { appStorage } from "../lib/appStorage";
import type { CampaignSession } from "../lib/operations/campaignSession";
import { logAppError } from "../lib/logAppError";
import { showNativeToast } from "../lib/nativeToast";

function shouldShowNotice(key: string) {
  try {
    return appStorage.getItem(key) !== "true";
  } catch (error) {
    logAppError(Copy.logScope, error, { step: "read" });
    return false;
  }
}

function rememberDismissal(key: string) {
  try {
    appStorage.setItem(key, "true");
  } catch (error) {
    logAppError(Copy.logScope, error, { step: "save" });
    showNativeToast(Copy.saveFailed);
  }
}

export function useLaunchNotice(promotions: AppPromotions | undefined, session?: CampaignSession) {
  const [closed, setClosed] = useState(false);
  const notice = promotions?.launch_popup;
  const loading = promotions === undefined;
  useEffect(() => {
    if (session && !loading && session.launchId === undefined) {
      session.launchId = notice?.campaignId ?? null;
    }
  }, [session, loading, notice]);
  return useMemo(() => {
    // Reserve the guide slot while the first request settles. The calendar stays interactive.
    if (loading) return <></>;
    if (!notice || closed || session?.closed) return null;
    if (session?.launchId !== undefined && session.launchId !== notice.campaignId) return null;
    const key = notice.hiddenKey ?? launchNoticeStorageKey(notice.campaignId);
    if (!shouldShowNotice(key)) return null;
    return (
      <LaunchNotice
        key={notice.campaignId}
        notice={notice}
        onDismiss={() => {
          if (session) session.closed = true;
          setClosed(true);
        }}
        onHide={() => rememberDismissal(key)}
      />
    );
  }, [closed, loading, notice, session]);
}
