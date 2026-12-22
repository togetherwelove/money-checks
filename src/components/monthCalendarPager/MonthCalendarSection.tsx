import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { MonthCalendar } from "../MonthCalendar";
import type { CalendarSelection } from "./monthCalendarPagerTypes";
import type { MonthPage } from "./monthCalendarPagerUtils";
import type { CalendarHeatmapMode } from "../../constants/calendarHeatmap";

type MonthCalendarSectionProps = CalendarSelection & {
  heatmapMode: CalendarHeatmapMode;
  isReadOnlyDueToPlanLimit: boolean;
  onCalendarHeightChange: (pageKey: string, height: number) => void;
  onSelectDate: (isoDate: string) => void;
  page: MonthPage;
};

function MonthCalendarSectionComponent({
  heatmapMode,
  isReadOnlyDueToPlanLimit,
  onCalendarHeightChange,
  onSelectDate,
  page,
  selectedDate,
  selectedWeekRef,
}: MonthCalendarSectionProps) {
  return (
    <View
      collapsable={false}
      style={styles.section}
      onLayout={(event) => onCalendarHeightChange(page.key, event.nativeEvent.layout.height)}
    >
      <MonthCalendar
        days={page.summary.days}
        heatmapMode={heatmapMode}
        isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
        onSelectDate={onSelectDate}
        selectedDate={selectedDate}
        selectedWeekRef={selectedWeekRef}
      />
    </View>
  );
}

export const MonthCalendarSection = memo(MonthCalendarSectionComponent);
const styles = StyleSheet.create({ section: { width: "100%" } });
