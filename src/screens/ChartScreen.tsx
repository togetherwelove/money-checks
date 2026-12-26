import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { AppBannerAd, BannerAdSlot } from "../components/AppBannerAd";
import { ScreenLoadingOverlay } from "../components/ScreenLoadingOverlay";
import { type ReactNode, useEffect, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChartMonthPager } from "../components/chartScreen/ChartMonthPager";
import { ChartMonthPageContent } from "../components/chartScreen/ChartMonthPageContent";
import { getAppColors } from "../constants/colors";
import { BannerAdLayout, DisplayAdPlacement } from "../constants/ads";
import { cooldownPassed } from "../lib/operations/adRules";
import type { OpenReportCategoryEntries } from "../constants/allEntries";
import type { LedgerScreenState } from "../hooks/useLedgerScreenState";
import { MonthlyInsightChartCopy } from "../constants/monthlyInsightCharts";
import { getCompactLabelTextStyle } from "../constants/uiStyles";
import { CompactTextProps } from "../constants/textLayout";

type ChartScreenProps = {
  tutorial?: ReactNode;
  renderScreenTitle: (titleLabel: string) => ReactNode;
  showsBannerAd: boolean;
  bannerCooldownMs?: number;
  reservesBannerAdSpace?: boolean;
  state: LedgerScreenState;
  onOpenReportCategoryEntries?: OpenReportCategoryEntries;
};

export function ChartScreen({
  tutorial,
  onOpenReportCategoryEntries,
  renderScreenTitle,
  showsBannerAd,
  bannerCooldownMs,
  reservesBannerAdSpace: reserveAdSpace = showsBannerAd,
  state,
}: ChartScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const reservesBannerAdSpace = useMemo(
    () => reserveAdSpace && cooldownPassed(DisplayAdPlacement.charts, bannerCooldownMs),
    [reserveAdSpace, bannerCooldownMs],
  );
  const bannerAd = useMemo(
    () => (showsBannerAd && reservesBannerAdSpace ? <AppBannerAd /> : null),
    [showsBannerAd, reservesBannerAdSpace],
  );

  useEffect(() => {
    if (state.currentChartMonth.scope === "all") {
      return;
    }

    void state.preloadChartEntries();
  }, [state.currentChartMonth.scope, state.preloadChartEntries]);

  return (
    <View style={styles.screen}>
      <BannerAdSlot style={[styles.adSlot, reservesBannerAdSpace && styles.reservedAdSlot]}>
        {bannerAd}
      </BannerAdSlot>
      {state.currentChartMonth.scope === "all" ? (
        <ChartMonthPageContent
          onOpenReportCategoryEntries={onOpenReportCategoryEntries}
          activeBookId={state.activeBook?.id ?? null}
          month={state.currentChartMonth}
          screenTitle={renderScreenTitle(state.currentChartMonth.title)}
        />
      ) : (
        <View style={styles.pagerLayer}>
          <Text {...CompactTextProps} style={styles.swipeHint}>
            {MonthlyInsightChartCopy.swipeHint}
          </Text>
          <ChartMonthPager
            isActive={!state.isLoading && !state.isLoadingChartEntries}
            onOpenReportCategoryEntries={onOpenReportCategoryEntries}
            activeBookId={state.activeBook?.id ?? null}
            currentMonth={state.currentChartMonth}
            nextMonth={state.nextChartMonth}
            onMoveMonth={(monthOffset) =>
              state.setVisibleChartMonth(
                new Date(
                  state.visibleChartMonth.getFullYear(),
                  state.visibleChartMonth.getMonth() + monthOffset,
                  1,
                ),
              )
            }
            previousMonth={state.previousChartMonth}
            renderScreenTitle={renderScreenTitle}
          />
        </View>
      )}
      {state.isLoading ||
      state.isLoadingChartEntries ||
      (state.currentChartMonth.scope === "all" && state.isLoadingTotalSummary) ? (
        <ScreenLoadingOverlay />
      ) : (
        tutorial
      )}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    swipeHint: { ...getCompactLabelTextStyle(), textAlign: "center" },
    adSlot: { flexShrink: 0 },
    reservedAdSlot: { height: BannerAdLayout.height + StyleSheet.hairlineWidth },
    pagerLayer: {
      flex: 1,
      minHeight: 0,
      overflow: "hidden",
    },
    screen: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
  }),
);
