import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { EntryAppendUi } from "../../constants/entryAppend";
import { HeaderActionUi, scrollEdgeFade } from "../../constants/headerActions";
import { AppLayout } from "../../constants/layout";
import { HOME_FOOTER_CLEARANCE, homeFooterInset } from "../../constants/menu";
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
  contentTop: number;
  calendar: ReactNode;
  transactionHeader: ReactNode;
  clipboardSuggestion?: ReactNode;
  renderTransactions: (
    inlineSuggestion: ReactNode,
    topInset: number,
    bottomInset: number,
  ) => ReactNode;
};

export function HomeAdaptiveLayout({
  hidden = false,
  reservesBannerAdSpace = false,
  selectedDate,
  selectedWeekRef,
  contentTop,
  calendar,
  transactionHeader,
  clipboardSuggestion,
  renderTransactions,
}: Props) {
  const styles = getStyles();
  useAppTheme();
  const { ref, onLayout, frame, division, insets } = useResponsiveFrame();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [calendarHeight, setCalendarHeight] = useState(0);
  const [suggestionHeight, setSuggestionHeight] = useState<number>(EntryAppendUi.previewHeight);
  const layout = homeLayout(
    frame,
    division,
    insets.bottom,
    reservesBannerAdSpace,
    clipboardSuggestion ? suggestionHeight : 0,
  );
  const footerInset = homeFooterInset(insets.bottom);
  const bottom = footerInset - HOME_FOOTER_CLEARANCE;
  const top = layout.columns ? Math.max(0, contentTop - insets.top) : 0;
  const calendarBottom = layout.columns ? HOME_FOOTER_CLEARANCE : 0;
  const listTop = reservesBannerAdSpace ? 0 : top;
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
  // A row should never reappear in the narrow gap below a pinned clipboard card.
  const pinnedOffer = layout.pinSuggestion ? offer : null;
  const listBottom = pinnedOffer ? 0 : HOME_FOOTER_CLEARANCE;
  const scrollMonth =
    !hidden &&
    layout.calendarLimit > 0 &&
    calendarHeight > layout.calendarLimit + top + calendarBottom;

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || hidden) return;
    if (!scrollMonth) {
      if (scroll.scrollTop > 0) scroll.scrollTo({ y: 0, animated: false });
      return;
    }
    const week = selectedWeekRef?.current?.getBoundingClientRect();
    // Keep the selection and tutorial inside the unobscured part of the calendar.
    const pane = calendarViewportRef.current?.getBoundingClientRect();
    if (!week?.height || !pane?.height) return;
    const weekTop = week.y - pane.y;
    const overflow = weekTop + week.height - pane.height;
    const delta = weekTop < 0 ? weekTop : Math.max(0, overflow);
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
      <View
        ref={calendarViewportRef}
        collapsable={false}
        style={[styles.calendarPane, layout.calendar]}
      >
        <ScrollView
          {...AppScrollBehavior}
          ref={scrollRef}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[
            styles.calendarContent,
            layout.columns && { paddingTop: top, paddingBottom: calendarBottom },
          ]}
          directionalLockEnabled
          nestedScrollEnabled
          onContentSizeChange={(_, height) => setCalendarHeight(height)}
          removeClippedSubviews={false}
          scrollEnabled={scrollMonth}
          scrollsToTop={false}
          style={layout.columns ? { marginTop: -top, marginBottom: -calendarBottom } : undefined}
        >
          {calendar}
        </ScrollView>
      </View>
      <View
        style={[
          styles.transactions,
          layout.columns && styles.splitTransactions,
          { marginTop: -listTop, marginBottom: footerInset - listBottom },
        ]}
      >
        <View style={styles.headerContent}>{transactionHeader}</View>
        {hidden
          ? null
          : renderTransactions(layout.pinSuggestion ? null : offer, listTop, listBottom)}
        {pinnedOffer}
      </View>
      {top > 0 ? (
        <View
          pointerEvents="none"
          style={[styles.topFade, { top: -top, height: Math.min(top, HeaderActionUi.buttonSize) }]}
        />
      ) : null}
      <View pointerEvents="none" style={[styles.bottomFade, { bottom }]} />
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
    topFade: scrollEdgeFade(getAppColors().screenBackground, "top"),
    bottomFade: scrollEdgeFade(getAppColors().screenBackground, "bottom"),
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
