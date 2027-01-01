import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { EntryAppendUi } from "../../constants/entryAppend";
import { FooterTabBarUi } from "../../constants/menu";
import { EntryHintTypography } from "../../constants/typography";
import { useAppGuides } from "../../contexts/AppGuides";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { fetchFirstLedgerEntryDate } from "../../lib/ledgerEntries";
import { tutorialSteps } from "../../lib/operations/tutorial";
import { finishTutorial, hasSeenTutorial } from "../../lib/screenTutorial";
import { runStartupCheck } from "../../lib/startupCheck";

type Props = { bookId: string; footerHeight: number };

export function FirstEntryHint({ bookId, footerHeight }: Props) {
  useAppTheme();
  const [empty, setEmpty] = useState(false);
  const step = tutorialSteps(useAppGuides().tutorial, { screen: "calendar" }).find(
    (item) => item.target === "append",
  );
  const enabled = Boolean(step && footerHeight);
  useEffect(() => {
    if (!enabled || hasSeenTutorial("calendar")) return;
    const controller = new AbortController();
    // The calendar only caches nearby months. An empty month isn't necessarily a new book.
    void runStartupCheck((signal) => fetchFirstLedgerEntryDate(bookId, signal), controller.signal)
      .then((date) => {
        if (controller.signal.aborted) return;
        if (date) finishTutorial("calendar");
        else setEmpty(true);
      })
      .catch(() => {
        // An optional hint must not interrupt entry or mark a failed lookup as seen.
      });
    return () => controller.abort();
  }, [bookId, enabled]);

  if (!empty || !step || !footerHeight) return null;
  return (
    <Text
      pointerEvents="none"
      accessibilityLabel={step.body}
      onLayout={() => {
        if (!hasSeenTutorial("calendar")) finishTutorial("calendar");
      }}
      numberOfLines={1}
      style={[getStyles().hint, { bottom: footerHeight + AppLayout.compactGap }]}
    >
      {step.title}
    </Text>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    hint: {
      ...EntryHintTypography,
      position: "absolute",
      right: FooterTabBarUi.horizontalInset,
      maxWidth: EntryAppendUi.hintMaxWidth,
      color: getAppColors().primary,
      backgroundColor: getAppColors().assetTint,
      paddingVertical: AppLayout.compactGap,
      paddingHorizontal: AppLayout.cardContentPadding,
      borderRadius: AppLayout.cardRadius,
      overflow: "hidden",
      fontWeight: "600",
    },
  }),
);
