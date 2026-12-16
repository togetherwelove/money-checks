import { Platform, Text, View } from "react-native";
import { ActionButton } from "../components/ActionButton";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { SubscriptionBenefits } from "../components/SubscriptionBenefits";
import { TextLinkButton } from "../components/TextLinkButton";
import { LegalLinks } from "../constants/legal";
import { SubscriptionMessages } from "../constants/subscription";
import { SubscriptionPageCopy } from "../constants/subscriptionPage";
import { getSubscriptionPageStyles } from "../constants/subscriptionPageStyles";
import { AppTextBreakProps } from "../constants/textLayout";
import { useAppTheme } from "../hooks/useAppTheme";
import { openExternalLink } from "../lib/openExternalLink";

type SubscriptionScreenProps = {
  hasAvailablePlusPackage: boolean;
  isPlusActive: boolean;
  onPurchasePlus: () => Promise<void>;
  onRestorePurchases: () => Promise<void>;
  plusPriceLabel: string | null;
};

export function SubscriptionScreen({
  hasAvailablePlusPackage,
  isPlusActive,
  onPurchasePlus,
  onRestorePurchases,
  plusPriceLabel,
}: SubscriptionScreenProps) {
  const styles = getSubscriptionPageStyles();
  useAppTheme();
  return (
    <SettingsPage>
      <View style={styles.intro}>
        <Text {...AppTextBreakProps} style={styles.headline}>
          {SubscriptionPageCopy.headline}
        </Text>
        <Text {...AppTextBreakProps} style={styles.description}>
          {SubscriptionPageCopy.description}
        </Text>
      </View>
      <SubscriptionBenefits />
      <View style={styles.plan}>
        <View style={styles.planHeading}>
          <Text style={styles.planTitle}>{SubscriptionPageCopy.planTitle}</Text>
          <Text style={styles.description}>{SubscriptionPageCopy.billingSummary}</Text>
        </View>
        <Text {...AppTextBreakProps} style={plusPriceLabel ? styles.price : styles.description}>
          {plusPriceLabel ?? SubscriptionMessages.priceUnavailable}
        </Text>
        {isPlusActive ? (
          <Text style={styles.activeState}>{SubscriptionMessages.plusSummary}</Text>
        ) : hasAvailablePlusPackage && plusPriceLabel ? (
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
