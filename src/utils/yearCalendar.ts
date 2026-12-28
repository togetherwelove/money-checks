import type { LayoutRectangle } from "react-native";
import {
  CALENDAR_DAYS_PER_WEEK,
  CALENDAR_WEEK_ROWS,
} from "../components/monthCalendarPager/calendarLayout";
import { YearCalendarUi as Ui } from "../constants/yearCalendar";
import { AppFontSize } from "../constants/typography";

export function buildYearMonths(year: number) {
  return Array.from({ length: Ui.columns * Ui.rows }, (_, index) => {
    const date = new Date(year, index, 1);
    const dayCount = new Date(year, index + 1, 0).getDate();
    return { date, days: Array.from({ length: dayCount }, (_, day) => day + 1) };
  });
}

export function getDayInMonth(date: Date, month: Date) {
  return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth()
    ? date.getDate()
    : null;
}

export function getYearGrid(
  viewport: LayoutRectangle,
  monthIndex: number,
  monthFrame?: LayoutRectangle,
  yearGap = 0,
) {
  const width = (viewport.width - Ui.gap * (Ui.columns + 1)) / Ui.columns;
  const dayWidth = (width - Ui.tilePadding * 2) / CALENDAR_DAYS_PER_WEEK;
  const minimumDaysHeight = Ui.minimumDayHeight * CALENDAR_WEEK_ROWS;
  const minimumRowHeight = Ui.minimumTitleHeight + minimumDaysHeight + Ui.minimumRowGap;
  const contentHeight = Math.max(
    Math.ceil(viewport.height),
    Ui.yearHeadingHeight + minimumRowHeight * Ui.rows + yearGap,
  );
  const rowHeight = (contentHeight - yearGap - Ui.yearHeadingHeight) / Ui.rows;
  const rowGap = Math.min(Ui.gap, rowHeight - minimumDaysHeight - Ui.minimumTitleHeight);
  const height = rowHeight - rowGap;
  const titleHeight = Math.min(Ui.titleHeight, height - minimumDaysHeight);
  const dayHeight = (height - titleHeight) / CALENDAR_WEEK_ROWS;
  const overflow = Math.max(0, contentHeight - viewport.height);
  const monthOffset = (index: number) => {
    const center = Ui.yearHeadingHeight + Math.floor(index / Ui.columns) * rowHeight + height / 2;
    return Math.min(overflow, Math.max(0, center - (viewport.height - yearGap) / 2));
  };
  const diameter = Math.min(dayWidth, dayHeight, AppFontSize.label / Ui.dayTextRatio);
  // The 12 months share the same seven columns and six possible week rows.
  const cells = Array.from({ length: CALENDAR_DAYS_PER_WEEK * CALENDAR_WEEK_ROWS }, (_, slot) => ({
    left: Ui.tilePadding + (slot % CALENDAR_DAYS_PER_WEEK) * dayWidth,
    top: titleHeight + Math.floor(slot / CALENDAR_DAYS_PER_WEEK) * dayHeight,
    width: dayWidth,
    height: dayHeight,
  }));
  return {
    viewport,
    yearGap,
    monthIndex,
    monthFrame: monthFrame?.width && monthFrame.height ? monthFrame : undefined,
    width,
    height,
    rowHeight,
    monthTitle: { lineHeight: titleHeight },
    contentHeight,
    yearStyle: { height: contentHeight },
    monthOffset,
    initialOffset: { x: 0, y: monthOffset(monthIndex) },
    cells,
    marker: { width: diameter, height: diameter, borderRadius: diameter / 2 },
    dayText: {
      fontSize: diameter * Ui.dayTextRatio,
      lineHeight: Math.round(dayHeight),
    },
  };
}

export type YearGrid = ReturnType<typeof getYearGrid>;

export function getMonthPosition(grid: YearGrid, index: number) {
  return {
    left: Ui.gap + (index % Ui.columns) * (grid.width + Ui.gap),
    top: Ui.yearHeadingHeight + Math.floor(index / Ui.columns) * grid.rowHeight,
  };
}

// Move the chosen tile's center onto the monthly calendar before zooming to the full year.
export function getYearZoom(grid: YearGrid, index: number, scrollY: number) {
  const { viewport, width, height, monthFrame: month } = grid;
  const { left, top } = getMonthPosition(grid, index);
  const scale = month?.width ? month.width / width : Ui.columns;
  const fromX = month ? month.x + month.width / 2 - viewport.x : viewport.width / 2;
  const fromY = month ? month.y + month.height / 2 - viewport.y : viewport.height / 2;
  const tileX = left + width / 2;
  // Each row scales around its own center. Offset adjacent rows by the extra
  // scaled height so the two sides of a year boundary move together.
  const rowCenter = grid.contentHeight / 2;
  const tileY = top + height / 2;
  return {
    scale,
    translateX: fromX - viewport.width / 2 - (tileX - viewport.width / 2) * scale,
    translateY: fromY + scrollY - rowCenter - (tileY - rowCenter) * scale,
    yearSpacing: grid.contentHeight * (scale - 1),
  };
}
