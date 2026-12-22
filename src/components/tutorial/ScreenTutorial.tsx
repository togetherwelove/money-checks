import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { isHomeSheetScreen } from "../../app/signedInNavigation";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import {
  ScreenTutorials,
  TutorialCopy as Copy,
  type TutorialScreen,
  TutorialUi as Ui,
} from "../../constants/screenTutorial";
import { AppTextBreakProps, CompactTextProps, ContentTextProps } from "../../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { finishTutorial, hasSeenTutorial } from "../../lib/screenTutorial";
import { ActionButton } from "../ActionButton";
import { TutorialSpotlight } from "./TutorialSpotlight";

type Props = {
  screen: TutorialScreen;
  footerHeight?: number;
  guest?: boolean;
  clipboard?: boolean;
  canAdd?: boolean;
  canCopy?: boolean;
  allPeriods?: boolean;
  onFinish?: () => void;
};

export function ScreenTutorial({
  screen,
  footerHeight = 0,
  guest,
  clipboard,
  canAdd = true,
  canCopy = true,
  allPeriods,
  onFinish,
}: Props) {
  const [finished, setFinished] = useState(() => hasSeenTutorial(screen));
  const [requestedIndex, setIndex] = useState(0);
  const description = useRef<ViewInstance>(null);
  useAppTheme();
  const finish = useCallback(() => {
    finishTutorial(screen);
    setFinished(true);
    onFinish?.();
  }, [screen, onFinish]);
  useEffect(() => {
    if (finished || !isHomeSheetScreen(screen)) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      finish();
      return true;
    });
    return () => subscription.remove();
  }, [finished, screen, finish]);
  if (finished) return null;
  const styles = getStyles();
  const steps = ScreenTutorials[screen].filter(
    ({ target }) =>
      (target !== "copy" || canCopy) &&
      (canAdd || (target !== "append" && target !== "categories")),
  );
  const index = Math.min(requestedIndex, steps.length - 1);
  const step =
    screen === "charts" && allPeriods ? { ...steps[index], ...Copy.allPeriods } : steps[index];
  const last = index === steps.length - 1;
  const body =
    step.target === "append" && guest
      ? Copy.guestEntry
      : step.target === "append" && clipboard
        ? Copy.clipboardEntry
        : step.body;
  const content = (
    <TutorialSpotlight
      key={step.target === "append" && clipboard ? step.target : undefined}
      target={step.target}
      footerHeight={footerHeight}
      onSkip={finish}
    >
      <View style={styles.card}>
        <ScrollView key={step.target} style={styles.scroll} bounces={false}>
          <View
            accessible
            accessibilityLabel={[Copy.progress(index + 1, steps.length), step.title, body].join(
              ". ",
            )}
            ref={description}
            onLayout={() => {
              if (description.current)
                AccessibilityInfo.sendAccessibilityEvent(description.current, "focus");
            }}
            style={styles.copy}
          >
            {steps.length > 1 && (
              <View style={styles.progress}>
                {steps.map(({ target }) => (
                  <View
                    key={target}
                    style={[styles.dot, target === step.target && styles.current]}
                  />
                ))}
              </View>
            )}
            <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.title}>
              {step.title}
            </Text>
            <Text {...AppTextBreakProps} {...ContentTextProps} style={styles.body}>
              {body}
            </Text>
          </View>
        </ScrollView>
        <View style={styles.actions}>
          {steps.length > 1 && (
            <Pressable accessibilityRole="button" onPress={finish} style={styles.textButton}>
              <Text {...CompactTextProps} style={styles.skip}>
                {Copy.skip}
              </Text>
            </Pressable>
          )}
          <View style={styles.spacer} />
          {index > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setIndex(index - 1)}
              style={styles.textButton}
            >
              <Text {...CompactTextProps} style={styles.previous}>
                {Copy.back}
              </Text>
            </Pressable>
          )}
          <ActionButton
            label={last ? Copy.done : Copy.next}
            onPress={last ? finish : () => setIndex(index + 1)}
            shape="capsule"
            variant="primary"
          />
        </View>
      </View>
    </TutorialSpotlight>
  );
  if (screen === "entry") return content;
  if (isHomeSheetScreen(screen)) {
    // Use the sheet's own safe area below its native header at every detent.
    return <SafeAreaProvider style={StyleSheet.absoluteFill}>{content}</SafeAreaProvider>;
  }
  return (
    <Modal
      transparent
      animationType="fade"
      supportedOrientations={Ui.orientations}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={finish}
    >
      {content}
    </Modal>
  );
}

const getStyles = createThemeValue(() => {
  const colors = getAppColors();
  return StyleSheet.create({
    card: {
      width: "100%",
      maxWidth: Ui.cardWidth,
      maxHeight: "100%",
      gap: AppLayout.cardGap,
      padding: Ui.cardPadding,
      borderRadius: Ui.cardRadius,
      backgroundColor: colors.surface,
    },
    scroll: { flexShrink: 1, flexGrow: 0 },
    copy: { gap: AppLayout.cardGap },
    progress: { flexDirection: "row", gap: AppLayout.compactGap },
    dot: {
      width: Ui.progressSize,
      height: Ui.progressSize,
      borderRadius: Ui.progressSize,
      backgroundColor: colors.border,
    },
    current: { width: Ui.progressActiveWidth, backgroundColor: colors.primary },
    title: {
      color: colors.text,
      fontSize: AppFontSize.title,
      lineHeight: AppLineHeight.title,
      fontWeight: "700",
    },
    body: {
      color: colors.mutedStrongText,
      fontSize: AppFontSize.label,
      lineHeight: AppLineHeight.label,
    },
    actions: { flexDirection: "row", alignItems: "center", gap: AppLayout.cardGap },
    spacer: { flex: 1 },
    textButton: {
      minHeight: Ui.actionHeight,
      minWidth: Ui.actionHeight,
      justifyContent: "center",
      alignItems: "center",
    },
    skip: { color: colors.mutedStrongText, fontSize: AppFontSize.body },
    previous: { color: colors.text, fontWeight: "600", fontSize: AppFontSize.body },
  });
});
