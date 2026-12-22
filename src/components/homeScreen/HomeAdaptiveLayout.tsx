import { type ReactNode, useLayoutEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { EntryAppendUi } from "../../constants/entryAppend";
import { AppLayout } from "../../constants/layout";
import { homeFooterInset } from "../../constants/menu";
import { ResponsiveLayout } from "../../constants/responsiveLayout";
import { AppScrollBehavior } from "../../constants/scroll";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useResponsiveFrame } from "../../hooks/useResponsiveFrame";
import { createThemeValue } from "../../lib/appTheme";
import { calendarViewportRef, clipboardSuggestionRef } from "../../lib/tutorialTargets";
import { homeLayout } from "../../utils/homeLayout";
import type { CalendarSelection } from "../monthCalendarPager/monthCalendarPagerTypes";

type Props = CalendarSelection & {
  hidden?: boolean;
  reservesBannerAdSpace?: boolean;
  calendar: ReactNode;
  transactionHeader: ReactNode;
  clipboardSuggestion?: ReactNode;
  renderTransactions: (inlineSuggestion?: ReactNode) => ReactNode;
};

export function HomeAdaptiveLayout({
  hidden = false,
  reservesBannerAdSpace = false,
  selectedDate,
  selectedWeekRef,
  calendar,
  transactionHeader,
  clipboardSuggestion,
  renderTransactions,
}: Props) {
  const styles = getStyles();
  useAppTheme();
  const { ref, onLayout, frame, division, insets } = useResponsiveFrame();
  const [calendarHeight, setCalendarHeight] = useState(0);
  const [suggestionHeight, setSuggestionHeight] = useState<number>(EntryAppendUi.previewHeight);
  const layout = homeLayout(
    frame,
    division,
    insets.bottom,
    reservesBannerAdSpace,
    clipboardSuggestion ? suggestionHeight : 0,
  );
  const offer =
    !hidden && clipboardSuggestion ? (
      <View
        ref={layout.pinSuggestion ? clipboardSuggestionRef : undefined}
        collapsable={false}
        style={styles.offer}
        onLayout={({ nativeEvent }) => setSuggestionHeight(nativeEvent.layout.height)}
      >
        {clipboardSuggestion}
      </View>
    ) : null;
  const scrollMonth = !hidden && layout.calendarLimit > 0 && calendarHeight > layout.calendarLimit;

  useLayoutEffect(() => {
    const scroll = calendarViewportRef.current;
    if (!scroll || hidden) return;
    if (!scrollMonth) {
      if (scroll.scrollTop > 0) scroll.scrollTo({ y: 0, animated: false });
      return;
    }
    const week = selectedWeekRef?.current?.getBoundingClientRect();
    const pane = scroll.getBoundingClientRect();
    if (!week?.height || !pane.height) return;
    const top = week.y - pane.y;
    const overflow = top + week.height - pane.height;
    const delta = top < 0 ? top : Math.max(0, overflow);
    if (delta) scroll.scrollTo({ y: Math.max(0, scroll.scrollTop + delta), animated: false });
  }, [
    hidden,
    scrollMonth,
    selectedDate,
    selectedWeekRef,
    calendarHeight,
    frame.width,
    layout.calendarLimit,
  ]);

  return (
    <View
      ref={ref}
      aria-hidden={hidden}
      pointerEvents={hidden ? "none" : "auto"}
      style={[
        styles.workspace,
        layout.columns && styles.columns,
        { gap: layout.gap },
        layout.padding,
        hidden && styles.hidden,
      ]}
      onLayout={onLayout}
    >
      <ScrollView
        {...AppScrollBehavior}
        ref={calendarViewportRef}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.calendarContent}
        directionalLockEnabled
        nestedScrollEnabled
        onContentSizeChange={(_, height) => setCalendarHeight(height)}
        removeClippedSubviews={false}
        scrollEnabled={scrollMonth}
        scrollsToTop={false}
        style={[styles.calendarPane, layout.calendar]}
      >
        {calendar}
      </ScrollView>
      <View
        style={[
          styles.transactions,
          layout.columns && styles.splitTransactions,
          { paddingBottom: homeFooterInset(insets.bottom) },
        ]}
      >
        <View style={styles.headerContent}>{transactionHeader}</View>
        {hidden ? null : renderTransactions(layout.pinSuggestion ? null : offer)}
        {layout.pinSuggestion ? offer : null}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    workspace: {
      flex: 1,
      minHeight: 0,
      width: "100%",
      maxWidth: ResponsiveLayout.workspaceMaxWidth,
      alignSelf: "center",
    },
    // Keep the month measurable for the zoom while the year is the first native child.
    hidden: { opacity: 0 },
    columns: { flexDirection: "row" },
    calendarPane: { flexGrow: 0, flexShrink: 0, minHeight: 0, minWidth: 0 },
    calendarContent: { paddingHorizontal: AppLayout.screenPadding },
    headerContent: { flexShrink: 0 },
    offer: {
      flexShrink: 0,
      width: "100%",
      maxWidth: AppLayout.pageContentMaxWidth,
      alignSelf: "center",
      paddingHorizontal: AppLayout.screenPadding,
      paddingTop: AppLayout.compactGap,
    },
    transactions: { flex: 1, minHeight: 0, minWidth: 0 },
    splitTransactions: {
      borderLeftWidth: AppLayout.dividerWidth,
      borderLeftColor: getAppColors().border,
    },
  }),
);
