import { WebMonthSwipe } from "../WebMonthSwipe.web";
import type { ComponentProps } from "react";
import type { ChartMonthPager as NativeChartMonthPager } from "./ChartMonthPager.native";
import { ChartMonthPageContent } from "./ChartMonthPageContent";

export function ChartMonthPager({
  activeBookId,
  currentMonth,
  isActive,
  onMoveMonth,
  onOpenReportCategoryEntries,
  renderScreenTitle,
}: ComponentProps<typeof NativeChartMonthPager>) {
  return (
    <WebMonthSwipe onMoveMonth={onMoveMonth}>
      <ChartMonthPageContent
        activeBookId={activeBookId}
        isActive={isActive}
        month={currentMonth}
        onOpenReportCategoryEntries={onOpenReportCategoryEntries}
        screenTitle={renderScreenTitle(currentMonth.title)}
      />
    </WebMonthSwipe>
  );
}
