import type { RefObject } from "react";
import type { ViewInstance } from "react-native";
import type { MonthPage } from "./monthCalendarPagerUtils";
import type { CalendarHeatmapMode } from "../../constants/calendarHeatmap";

export type MonthOffset = -1 | 0 | 1;

export type CalendarSelection = {
  selectedDate: string;
  selectedWeekRef?: RefObject<ViewInstance | null>;
};

export type MonthCalendarPagerProps = CalendarSelection & {
  currentPage: MonthPage;
  heatmapMode: CalendarHeatmapMode;
  isReadOnlyDueToPlanLimit?: boolean;
  nextPage: MonthPage;
  onMoveMonth: (monthOffset: MonthOffset) => void;
  onSelectDate: (isoDate: string) => void;
  previousPage: MonthPage;
};
