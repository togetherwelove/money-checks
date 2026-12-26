import { Platform, Text, View } from "react-native";
import { ActionButton } from "../components/ActionButton";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsValueRow } from "../components/appSettings/SettingsValueRow";
import { SubscriptionBenefits } from "../components/SubscriptionBenefits";
import { TextLinkButton } from "../components/TextLinkButton";
import { LegalLinks } from "../constants/legal";
import { ChatGptCopy } from "../constants/chatGptConnection";
import { SubscriptionMessages } from "../constants/subscription";
import { SubscriptionPageCopy } from "../constants/subscriptionPage";
import { getSubscriptionPageStyles } from "../constants/subscriptionPageStyles";
import { AppTextBreakProps } from "../constants/textLayout";
import { usePromotionCopy } from "../contexts/AppPromotions";
import { useAppTheme } from "../hooks/useAppTheme";
import { openExternalLink } from "../lib/openExternalLink";

type SubscriptionScreenProps = {
  chatGptStatus: string;
  onOpenSubscriptionManagement: () => Promise<void>;
  hasAvailablePlusPackage: boolean;
  isPlusActive: boolean;
  onOpenChatGpt: () => void;
  onPurchasePlus: () => Promise<void>;
  onRestorePurchases: () => Promise<void>;
  plusPriceLabel: string | null;
};

export function SubscriptionScreen({
  chatGptStatus,
  onOpenSubscriptionManagement,
  hasAvailablePlusPackage,
  isPlusActive,
  onOpenChatGpt,
  onPurchasePlus,
  onRestorePurchases,
  plusPriceLabel,
}: SubscriptionScreenProps) {
  const styles = getSubscriptionPageStyles();
  useAppTheme();
  const promotions = usePromotionCopy();
  const intro = !isPlusActive && promotions?.plus_intro;
  return (
    <SettingsPage>
      {isPlusActive ? (
        <SettingsGroup>
          <SettingsValueRow
            label={SubscriptionMessages.manageAction}
            value={SubscriptionMessages.plusSummary}
            valueStyle={styles.benefitValue}
            indicator="right"
            onPress={onOpenSubscriptionManagement}
          />
          <SettingsValueRow
            label={ChatGptCopy.title}
            value={chatGptStatus}
            accessibilityLabel={ChatGptCopy.title}
            accessibilityValue={{ text: chatGptStatus }}
            indicator="right"
            onPress={onOpenChatGpt}
          />
          {plusPriceLabel ? (
            <SettingsValueRow label={SubscriptionPageCopy.planTitle} value={plusPriceLabel} />
          ) : null}
        </SettingsGroup>
      ) : null}
      {intro ? (
        <View key={intro.campaignId} style={styles.intro} onLayout={intro.onShown}>
          <Text {...AppTextBreakProps} style={styles.headline}>
            {intro.title}
          </Text>
          <Text {...AppTextBreakProps} style={styles.description}>
            {intro.description}
          </Text>
        </View>
      ) : null}
      <SubscriptionBenefits
        promotions={promotions}
        onOpenChatGpt={isPlusActive ? undefined : onOpenChatGpt}
      />
      {!isPlusActive ? (
        <View style={styles.plan}>
          <View style={styles.planHeading}>
            <Text style={styles.planTitle}>{SubscriptionPageCopy.planTitle}</Text>
            <Text style={styles.description}>{SubscriptionPageCopy.billingSummary}</Text>
          </View>
          <Text {...AppTextBreakProps} style={plusPriceLabel ? styles.price : styles.description}>
            {plusPriceLabel ?? SubscriptionMessages.priceUnavailable}
          </Text>
          {hasAvailablePlusPackage && plusPriceLabel ? (
            <ActionButton
              fullWidth
              shape="capsule"
              label={SubscriptionMessages.purchaseAction}
              onPress={onPurchasePlus}
              size="large"
              variant="primary"
            />
          ) : (
            <Text {...AppTextBreakProps} style={styles.description}>
              {SubscriptionMessages.purchaseError}
            </Text>
          )}
        </View>
      ) : null}
      <View style={styles.details}>
        <Text {...AppTextBreakProps} style={styles.description}>
          {isPlusActive
            ? SubscriptionMessages.activeRenewalNotice
            : Platform.OS === "android"
              ? SubscriptionMessages.androidRenewalNotice
              : SubscriptionMessages.renewalNotice}
        </Text>
        <View style={styles.legalLinks}>
          <TextLinkButton label={SubscriptionMessages.restoreAction} onPress={onRestorePurchases} />
          <TextLinkButton
            accessibilityRole="link"
            label={SubscriptionPageCopy.privacyAction}
            onPress={() => {
              void openExternalLink(LegalLinks.privacyPolicyUrl);
            }}
          />
          <TextLinkButton
            accessibilityRole="link"
            label={SubscriptionPageCopy.termsAction}
            onPress={() => {
              void openExternalLink(LegalLinks.termsOfUseUrl);
            }}
          />
        </View>
      </View>
    </SettingsPage>
  );
}
