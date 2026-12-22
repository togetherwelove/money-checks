import { AppPagerScrollBehavior } from "../../constants/scroll";
import { CURRENT_PAGE_INDEX, useMonthPager } from "../../hooks/useMonthPager";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { StyleSheet } from "react-native";
import PagerView from "react-native-pager-view";

import type { ChartMonthData } from "../../hooks/ledgerScreenState/types";
import type { OpenReportCategoryEntries } from "../../constants/allEntries";
import { ChartMonthPageContent } from "./ChartMonthPageContent";

type ChartMonthPagerProps = {
  activeBookId?: string | null;
  currentMonth: ChartMonthData;
  nextMonth: ChartMonthData;
  onMoveMonth: (monthOffset: -1 | 1) => void;
  onOpenReportCategoryEntries?: OpenReportCategoryEntries;
  previousMonth: ChartMonthData;
  renderScreenTitle: (titleLabel: string) => ReactNode;
  isActive?: boolean;
};

export function ChartMonthPager({
  activeBookId = null,
  currentMonth,
  nextMonth,
  onMoveMonth,
  onOpenReportCategoryEntries,
  previousMonth,
  renderScreenTitle,
  isActive = true,
}: ChartMonthPagerProps) {
  const currentMonthKey = currentMonth.key;
  const isFocused = useIsFocused();
  const hasUserDraggedRef = useRef(false);
  const pager = useMonthPager(() => {
    hasUserDraggedRef.current = false;
  });
  const currentMonthKeyRef = useRef(currentMonthKey);
  const pendingMonthOffsetRef = useRef<-1 | 0 | 1>(0);
  const [isInteractionLocked, setIsInteractionLocked] = useState(false);

  useEffect(() => {
    if (currentMonthKeyRef.current === currentMonthKey) {
      return;
    }

    currentMonthKeyRef.current = currentMonthKey;
    hasUserDraggedRef.current = false;
    pendingMonthOffsetRef.current = 0;
    setIsInteractionLocked(false);
  }, [currentMonthKey]);

  useEffect(() => {
    if (!isFocused) hasUserDraggedRef.current = false;
  }, [isFocused]);

  function handlePageSelected(pageIndex: number) {
    if (!isFocused || !hasUserDraggedRef.current) return;
    const monthOffset = resolveMonthOffsetFromPageIndex(pageIndex);
    if (monthOffset === 0 || pendingMonthOffsetRef.current !== 0) {
      return;
    }

    pendingMonthOffsetRef.current = monthOffset;
    hasUserDraggedRef.current = false;
    setIsInteractionLocked(true);
    onMoveMonth(monthOffset);
  }

  return (
    <PagerView
      key={currentMonthKey}
      {...pager}
      {...AppPagerScrollBehavior}
      orientation="horizontal"
      scrollEnabled={isFocused && !isInteractionLocked}
      onPageScrollStateChanged={(event) => {
        if (event.nativeEvent.pageScrollState === "dragging") {
          hasUserDraggedRef.current = isFocused;
        } else if (event.nativeEvent.pageScrollState === "idle") {
          hasUserDraggedRef.current = false;
        }
      }}
      style={styles.pager}
      onPageSelected={(event) => {
        handlePageSelected(event.nativeEvent.position);
      }}
    >
      <ChartMonthPageContent
        onOpenReportCategoryEntries={onOpenReportCategoryEntries}
        activeBookId={activeBookId}
        month={previousMonth}
        isActive={false}
        screenTitle={renderScreenTitle(previousMonth.title)}
      />
      <ChartMonthPageContent
        onOpenReportCategoryEntries={onOpenReportCategoryEntries}
        activeBookId={activeBookId}
        month={currentMonth}
        isActive={isActive}
        screenTitle={renderScreenTitle(currentMonth.title)}
      />
      <ChartMonthPageContent
        onOpenReportCategoryEntries={onOpenReportCategoryEntries}
        activeBookId={activeBookId}
        month={nextMonth}
        isActive={false}
        screenTitle={renderScreenTitle(nextMonth.title)}
      />
    </PagerView>
  );
}

function resolveMonthOffsetFromPageIndex(pageIndex: number): -1 | 0 | 1 {
  if (pageIndex === CURRENT_PAGE_INDEX - 1) {
    return -1;
  }

  if (pageIndex === CURRENT_PAGE_INDEX + 1) {
    return 1;
  }

  return 0;
}

const styles = StyleSheet.create({
  pager: {
    flex: 1,
    width: "100%",
  },
});
