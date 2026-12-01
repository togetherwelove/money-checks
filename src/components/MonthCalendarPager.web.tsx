import { WebMonthSwipe } from "./WebMonthSwipe.web";
import { MonthCalendar } from "./MonthCalendar";
import type { MonthCalendarPagerProps } from "./monthCalendarPager/monthCalendarPagerTypes";

export function MonthCalendarPager({
  currentPage,
  isCalendarHeatmapEnabled,
  isReadOnlyDueToPlanLimit,
  onMoveMonth,
  onSelectDate,
  selectedDate,
}: MonthCalendarPagerProps) {
  return (
    <WebMonthSwipe onMoveMonth={onMoveMonth}>
      <MonthCalendar
        days={currentPage.summary.days}
        isHeatmapEnabled={isCalendarHeatmapEnabled}
        isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
        onSelectDate={onSelectDate}
        selectedDate={selectedDate}
      />
    </WebMonthSwipe>
  );
}
