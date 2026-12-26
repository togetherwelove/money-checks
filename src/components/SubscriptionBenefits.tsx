import { Pressable, Text, View } from "react-native";
import { SubscriptionPageBenefits } from "../constants/subscriptionPage";
import type { AppPromotions } from "../constants/appPromotions";
import { getSubscriptionPageStyles } from "../constants/subscriptionPageStyles";
import { SettingsRows } from "./appSettings/SettingsGroup";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { getAppColors } from "../constants/colors";
import { AppTextBreakProps } from "../constants/textLayout";
import { SettingValueActionStyle } from "../constants/uiStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { Feather } from "./AppIcons";

type Props = { promotions: AppPromotions | undefined; onOpenChatGpt?: () => void };

export function SubscriptionBenefits({ promotions, onOpenChatGpt }: Props) {
  useAppTheme();
  const styles = getSubscriptionPageStyles();
  const group = getSettingsGroupStyles();
  if (!promotions || !SubscriptionPageBenefits.some(({ placement }) => promotions[placement]))
    return null;
  return (
    <View style={styles.benefits}>
      <SettingsRows>
        {SubscriptionPageBenefits.map((benefit) => {
          const copy = promotions[benefit.placement];
          if (!copy) return null;
          const isChatGpt = "action" in benefit && benefit.action === "chatgpt-connection";
          const interactive = isChatGpt && !!onOpenChatGpt;
          const row = (
            <View
              key={copy.campaignId ?? benefit.icon}
              style={styles.benefit}
              onLayout={copy.onShown}
            >
              <Feather
                name={benefit.icon}
                size={SettingsGroupDesign.iconSize}
                color={getAppColors().mutedStrongText}
              />
              <View style={styles.benefitContent}>
                <Text {...AppTextBreakProps} style={styles.benefitTitle}>
                  {copy.title}
                </Text>
                <Text {...AppTextBreakProps} style={styles.description}>
                  {copy.description}
                </Text>
                {interactive ? (
                  <View style={SettingValueActionStyle}>
                    <Text style={styles.benefitValue}>{benefit.value}</Text>
                    <Feather
                      name="chevron-right"
                      size={SettingsGroupDesign.chevronSize}
                      color={getAppColors().primary}
                    />
                  </View>
                ) : null}
              </View>
              {!isChatGpt ? <Text style={styles.benefitValue}>{benefit.value}</Text> : null}
            </View>
          );
          return interactive ? (
            <Pressable
              key={benefit.icon}
              accessibilityRole="button"
              accessibilityLabel={`${copy.title}, ${copy.description} ${benefit.value}`}
              onPress={onOpenChatGpt}
              style={({ pressed }) => pressed && group.pressed}
            >
              {row}
            </Pressable>
          ) : (
            row
          );
        })}
      </SettingsRows>
    </View>
  );
}
