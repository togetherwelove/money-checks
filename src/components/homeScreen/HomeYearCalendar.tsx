import { useIsFocused } from "@react-navigation/native";
import {
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  BackHandler,
  StyleSheet,
  View,
  type ViewInstance,
  ScrollView,
} from "react-native";
import type { CalendarHeatmapMode } from "../../constants/calendarHeatmap";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { homeFooterInset } from "../../constants/menu";
import { scrollEdgeFade } from "../../constants/headerActions";
import { YearCalendarUi as Ui } from "../../constants/yearCalendar";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useResponsiveFrame } from "../../hooks/useResponsiveFrame";
import { singlePanePadding } from "../../utils/windowDivision";
import { useYearCalendarHeatmap, type YearHeatmapSource } from "../../hooks/useYearCalendarHeatmap";
import { useYearCalendarWindow } from "../../hooks/useYearCalendarWindow";
import { useYearCalendarZoom } from "../../hooks/useYearCalendarZoom";
import { createThemeValue } from "../../lib/appTheme";
import { parseIsoDate } from "../../utils/calendar";
import { getMonthPosition, getYearGrid } from "../../utils/yearCalendar";
import { YearCalendarSection } from "./YearCalendarSection";

export type HomeYearCalendarHandle = { scrollToToday: () => void };

type Props = {
  ref?: Ref<HomeYearCalendarHandle>;
  headerHeight: number;
  initialMonth: Date;
  heatmap: YearHeatmapSource | null;
  heatmapMode: CalendarHeatmapMode;
  monthRef: RefObject<ViewInstance | null>;
  todayIsoDate: string;
  onListLayout: () => void;
  onSelectMonth: (month: Date) => void;
  onClose: () => void;
};

export function HomeYearCalendar({
  ref,
  headerHeight,
  initialMonth,
  heatmap,
  heatmapMode,
  monthRef,
  todayIsoDate,
  onListLayout,
  onSelectMonth,
  onClose,
}: Props) {
  useAppTheme();
  const styles = getStyles();
  const focused = useIsFocused();
  const calendar = useYearCalendarWindow(initialMonth, focused);
  const { list, position } = calendar;
  const grid = list?.grid ?? null;
  const today = useMemo(() => parseIsoDate(todayIsoDate), [todayIsoDate]);
  const visibleYear = list?.visibleYear ?? initialMonth.getFullYear();
  const [heatmapYear, setHeatmapYear] = useState(visibleYear);
  const viewport = useRef<ViewInstance>(null);
  const screen = useResponsiveFrame();
  const { top: safeTop, bottom: safeBottom } = screen.insets;
  const topClearance = Math.max(0, headerHeight - safeTop);
  // A single gap between years clears both rows of controls when aligned with a year.
  const yearGap = Math.max(topClearance, homeFooterInset(safeBottom) - safeBottom);
  const exiting = useRef(false);
  const { styleForYear, closing, setExit, reduceMotion } = useYearCalendarZoom(
    grid,
    initialMonth.getFullYear(),
    onClose,
  );
  const yearSettled = visibleYear === heatmapYear;
  const expenses = useYearCalendarHeatmap(heatmapYear, heatmap, focused && !closing && yearSettled);
  useEffect(() => {
    if (!heatmap || !focused || closing || visibleYear === heatmapYear) return;
    const timer = setTimeout(() => setHeatmapYear(visibleYear), Ui.heatmapDelayMs);
    return () => clearTimeout(timer);
  }, [closing, focused, heatmap, heatmapYear, visibleYear]);
  const finish = useCallback(
    (month?: Date) => {
      if (exiting.current) return;
      exiting.current = true;
      const target = month ?? initialMonth;
      const index = target.getMonth();
      const offset = grid
        ? (position.current.year - target.getFullYear() + position.current.fraction) *
          grid.contentHeight
        : 0;
      const top = grid ? getMonthPosition(grid, index).top - offset : 0;
      const visible = grid && top < grid.viewport.height && top + grid.height > -topClearance;
      setExit({ year: target.getFullYear(), monthIndex: visible ? index : null, scrollY: offset });
      if (month) onSelectMonth(month);
    },
    [setExit, initialMonth, onSelectMonth, grid, position, topClearance],
  );
  useEffect(() => {
    if (!focused) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      finish();
      return true;
    });
    return () => subscription.remove();
  }, [focused, finish]);

  useImperativeHandle(ref, () => ({
    scrollToToday() {
      if (!exiting.current) calendar.scrollToMonth(today, reduceMotion === false);
    },
  }));

  return (
    <View
      ref={screen.ref}
      onLayout={screen.fold ? screen.onLayout : undefined}
      onAccessibilityEscape={() => finish()}
      pointerEvents={closing ? "none" : "auto"}
      style={screen.division ? [styles.screen, singlePanePadding(screen.division)] : styles.screen}
    >
      <View style={[styles.grid, { marginTop: safeTop, marginBottom: safeBottom }]}>
        {list ? (
          <ScrollView
            style={styles.content}
            contentContainerStyle={{ paddingTop: topClearance }}
            automaticallyAdjustContentInsets={false}
            ref={calendar.scroll}
            key={list.revision}
            onLayout={() => {
              calendar.restore();
              onListLayout();
            }}
            contentOffset={list.contentOffset}
            contentInsetAdjustmentBehavior="never"
            showsVerticalScrollIndicator={false}
            maintainVisibleContentPosition={Ui.maintainPosition}
            removeClippedSubviews={false}
            scrollEventThrottle={Ui.scrollEventThrottleMs}
            onScrollBeginDrag={calendar.onScrollBeginDrag}
            onScroll={calendar.onScroll}
            onMomentumScrollEnd={calendar.onMomentumScrollEnd}
          >
            {calendar.years.map((year) => (
              <View key={year} collapsable={false} style={list.grid.yearStyle}>
                {Math.abs(year - visibleYear) <= Ui.adjacentYears ? (
                  <Animated.View style={[styles.content, styleForYear?.(year)]}>
                    <YearCalendarSection
                      year={year}
                      heatmap={yearSettled && year === visibleYear ? expenses : undefined}
                      heatmapMode={heatmapMode}
                      grid={list.grid}
                      today={today}
                      onSelectMonth={finish}
                    />
                  </Animated.View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : null}
        {/* The zoom origin stays below the toolbar while the scroll view extends behind it. */}
        <View
          ref={viewport}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { top: topClearance }]}
          onLayout={({ nativeEvent: { layout } }) => {
            if (layout.width <= 0 || layout.height <= 0) return;
            const bounds = viewport.current?.getBoundingClientRect() ?? layout;
            const previous = grid?.viewport;
            if (
              previous &&
              previous.width === layout.width &&
              previous.height === layout.height &&
              previous.x === bounds.x &&
              previous.y === bounds.y &&
              grid.yearGap === yearGap
            )
              return;
            const next = getYearGrid(
              { ...layout, x: bounds.x, y: bounds.y },
              initialMonth.getMonth(),
              monthRef.current?.getBoundingClientRect(),
              yearGap,
            );
            calendar.reset(next);
          }}
        />
        <View pointerEvents="none" style={styles.topFade} />
        <View pointerEvents="none" style={styles.bottomFade} />
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: { ...StyleSheet.absoluteFill, backgroundColor: getAppColors().screenBackground },
    content: { flex: 1 },
    topFade: scrollEdgeFade(getAppColors().screenBackground, "top"),
    bottomFade: scrollEdgeFade(getAppColors().screenBackground, "bottom"),
    grid: {
      flex: 1,
      minHeight: 0,
      overflow: "hidden",
      alignSelf: "center",
      width: "100%",
      maxWidth: AppLayout.pageContentMaxWidth,
    },
  }),
);
