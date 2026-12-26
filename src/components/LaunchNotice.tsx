import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import type { LaunchPromotion } from "../constants/appPromotions";
import { LaunchNoticeCopy as Copy } from "../constants/launchNotice";
import { getAppColors } from "../constants/colors";
import { AppLayout } from "../constants/layout";
import { TutorialUi } from "../constants/screenTutorial";
import { SettingsGroupDesign as Design } from "../constants/settingsGroupStyles";
import { AppTextBreakProps, ContentTextProps } from "../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../constants/typography";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { ActionButton } from "./ActionButton";
import { Feather } from "./AppIcons";
import { ComposerBlockingModal } from "./ComposerBlockingModal";

const appIcon = require("../../assets/app/icon.png");

type Props = { notice: LaunchPromotion; onDismiss: () => void; onHide: () => void };

export function LaunchNotice({ notice, onDismiss, onHide }: Props) {
  useAppTheme();
  const styles = getStyles();
  const [visible, setVisible] = useState(true);
  // Changing screens during the iOS fade can unmount the modal before native onDismiss.
  const pendingDismiss = useRef<(() => void) | null>(null);
  const finishDismissal = useCallback(() => {
    const finish = pendingDismiss.current;
    pendingDismiss.current = null;
    finish?.();
  }, []);
  useEffect(() => finishDismissal, [finishDismissal]);
  const close = () => {
    if (Platform.OS !== "ios") return onDismiss();
    pendingDismiss.current = onDismiss;
    setVisible(false);
  };
  const hide = () => {
    if (pendingDismiss.current) return;
    close();
    onHide();
  };

  return (
    <ComposerBlockingModal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
      onShow={notice.onShown}
      onDismiss={finishDismissal}
    >
      <View style={styles.center} accessibilityViewIsModal onAccessibilityEscape={close}>
        <View style={styles.card}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} bounces={false}>
            <Image source={appIcon} style={styles.logo} accessible={false} />
            <Text
              {...AppTextBreakProps}
              {...ContentTextProps}
              accessibilityRole="header"
              style={styles.title}
            >
              {notice.title}
            </Text>
            <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.description}>
              {notice.description}
            </Text>
            {notice.example ? (
              <View style={styles.example} accessible accessibilityLabel={notice.example}>
                <Feather
                  name="message-circle"
                  size={Design.chevronSize}
                  color={getAppColors().primary}
                />
                <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.prompt}>
                  {notice.example}
                </Text>
              </View>
            ) : null}
            {notice.path ? (
              <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.path}>
                {notice.path}
              </Text>
            ) : null}
          </ScrollView>
          <View style={styles.actions}>
            <ActionButton label={Copy.hide} onPress={hide} shape="capsule" disabled={!visible} />
            <ActionButton
              label={Copy.close}
              onPress={close}
              shape="capsule"
              fullWidth
              variant="primary"
              disabled={!visible}
            />
          </View>
        </View>
      </View>
    </ComposerBlockingModal>
  );
}

const getStyles = createThemeValue(() => {
  const colors = getAppColors();
  const body = {
    color: colors.mutedText,
    fontSize: AppFontSize.body,
    lineHeight: AppLineHeight.body,
    textAlign: "center",
  } as const;
  return StyleSheet.create({
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: TutorialUi.edge },
    card: {
      width: "100%",
      maxWidth: TutorialUi.cardWidth,
      maxHeight: "100%",
      gap: Design.verticalPadding,
      padding: Design.horizontalPadding,
      borderRadius: Design.radius,
      backgroundColor: colors.surface,
    },
    scroll: { flexShrink: 1, flexGrow: 0 },
    body: { alignItems: "center", gap: Design.contentGap },
    logo: {
      width: Design.singleLineHeight,
      height: Design.singleLineHeight,
      borderRadius: AppLayout.cardRadius,
      backgroundColor: colors.appIconBackground,
    },
    title: {
      color: colors.text,
      textAlign: "center",
      fontSize: AppFontSize.title,
      lineHeight: AppLineHeight.title,
      fontWeight: "700",
    },
    description: body,
    example: {
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.listItemGap,
      padding: AppLayout.cardContentPadding,
      borderRadius: AppLayout.cardRadius,
      backgroundColor: colors.assetTint,
    },
    prompt: { ...body, flexShrink: 1, color: colors.primary, fontWeight: "600" },
    path: { ...body, fontSize: AppFontSize.caption, lineHeight: AppLineHeight.caption },
    actions: { flexDirection: "row", gap: AppLayout.cardGap },
  });
});
