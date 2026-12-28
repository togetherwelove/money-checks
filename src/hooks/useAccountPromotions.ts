import { useMemo } from "react";
import type { SubscriptionBilling } from "../constants/subscription";
import type { Campaign } from "../constants/appPromotions";
import type { CampaignSession } from "../lib/operations/campaignSession";
import type { LedgerAppScreen } from "../types/app";
import { useChatGptConnection } from "./useChatGptConnection";
import { useLaunchNotice } from "./useLaunchNotice";

type Options = {
  userId: string;
  screen: LedgerAppScreen;
  subscription: { isLoading: boolean; isPlusActive: boolean; billing: SubscriptionBilling };
  campaigns?: Campaign[];
  campaignSession: CampaignSession;
};

export function useAccountPromotions({
  userId,
  screen,
  subscription,
  campaigns,
  campaignSession,
}: Options) {
  const audience = subscription.isPlusActive ? "plus" : "free";
  const eligible = useMemo(
    () =>
      campaigns && !subscription.isLoading && subscription.billing !== "unverified"
        ? campaignSession.select(campaigns, audience, false)
        : undefined,
    [campaignSession, campaigns, subscription.isLoading, subscription.billing, audience],
  );
  // Skip the extra permission query for opted-out users and unrelated campaigns.
  const checkPromotion =
    subscription.isPlusActive &&
    !!eligible &&
    Object.values(eligible).some(
      (item) =>
        item.hideIfConnected &&
        (item.placement !== "launch_popup" ||
          (!campaignSession.closed && campaignSession.launchId !== null)),
    );
  const chatGpt = useChatGptConnection(userId, subscription.isPlusActive, screen, checkPromotion);
  const status = chatGpt.connection.status;
  const excludeConnected = checkPromotion && status !== "disconnected" && status !== "reconnect";
  const promotions = useMemo(
    () =>
      excludeConnected && campaigns ? campaignSession.select(campaigns, audience, true) : eligible,
    [campaignSession, campaigns, eligible, audience, excludeConnected],
  );
  const launchNotice = useLaunchNotice(
    checkPromotion && status === "checking" ? undefined : promotions,
    campaignSession,
  );
  return { promotions, launchNotice, chatGpt };
}
