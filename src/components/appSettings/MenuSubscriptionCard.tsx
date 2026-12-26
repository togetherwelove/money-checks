import { Pressable, StyleSheet, Text, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { MenuSubscriptionCopy, MenuSubscriptionDesign } from "../../constants/allMenu";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { SubscriptionMessages } from "../../constants/subscription";
import {
  AppTextBreakProps,
  ContentTextProps,
  OneLineTextFitProps,
} from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { usePromotionCopy } from "../../contexts/AppPromotions";
import { createThemeValue } from "../../lib/appTheme";
import { SettingsActionRow } from "./SettingsActionRow";
import { SettingsGroup } from "./SettingsGroup";

type Props = { isPlusActive: boolean; onPress: () => void };

export function MenuSubscriptionCard({ isPlusActive, onPress }: Props) {
  useAppTheme();
  const styles = getStyles();
  const banner = usePromotionCopy()?.menu_banner;
  const actionLabel = isPlusActive
    ? SubscriptionMessages.manageAction
    : MenuSubscriptionCopy.upgradeAction;
  if (!banner) {
    return (
      <SettingsGroup>
        <SettingsActionRow
          label={
            isPlusActive ? SubscriptionMessages.manageAction : SubscriptionMessages.screenTitle
          }
          leadingIcon="credit-card"
          onPress={onPress}
        />
      </SettingsGroup>
    );
  }
  return (
    <View key={banner.campaignId} style={styles.banner} onLayout={banner.onShown}>
      <View style={styles.content}>
        <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.message}>
          <Text style={styles.highlight}>{banner.title}</Text>
          {"\n"}
          {banner.description}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${SubscriptionMessages.screenTitle} ${actionLabel}`}
        onPress={onPress}
        hitSlop={MenuSubscriptionDesign.buttonHitSlop}
        style={styles.button}
      >
        <Text {...OneLineTextFitProps} style={styles.buttonText}>
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const cardBorderWidth = StyleSheet.hairlineWidth;

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    banner: {
      ...getSettingsGroupStyles().card,
      backgroundColor: getAppColors().surfaceMuted,
      borderWidth: cardBorderWidth,
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: SettingsGroupDesign.contentGap,
      paddingHorizontal: SettingsGroupDesign.horizontalPadding - cardBorderWidth,
      paddingVertical: SettingsGroupDesign.verticalPadding - cardBorderWidth,
    },
    content: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: MenuSubscriptionDesign.copyMinimumWidth,
      minWidth: MenuSubscriptionDesign.copyMinimumWidth,
    },
    highlight: { fontWeight: "700" },
    message: {
      color: getAppColors().mutedText,
      fontSize: SettingsGroupDesign.labelFontSize,
      lineHeight: SettingsGroupDesign.labelLineHeight,
      fontWeight: "400",
    },
    button: {
      flexShrink: 0,
      marginLeft: "auto",
      borderRadius: MenuSubscriptionDesign.buttonHeight / 2,
      minHeight: MenuSubscriptionDesign.buttonHeight,
      paddingHorizontal: MenuSubscriptionDesign.buttonHorizontalPadding,
      paddingVertical: MenuSubscriptionDesign.buttonVerticalPadding,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: getAppColors().text,
    },
    buttonText: {
      color: getAppColors().background,
      fontSize: SettingsGroupDesign.descriptionFontSize,
      lineHeight: SettingsGroupDesign.descriptionLineHeight,
      fontWeight: "400",
    },
  }),
);
