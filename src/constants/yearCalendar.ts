import { AppLayout } from "./layout";
import { AppFontSize, AppLineHeight } from "./typography";

// Ledger dates use a four-digit year (YYYY-MM-DD).
export const YearCalendarRange = { first: 1000, last: 9999 } as const;

const yearsOnEachSide = 3;

export const YearCalendarUi = {
  yearsOnEachSide,
  yearCount: yearsOnEachSide * 2 + 1,
  adjacentYears: 1,
  maintainPosition: { minIndexForVisible: 0 },
  scrollEventThrottleMs: 16,
  scrollEdgeEffects: { top: "hidden", bottom: "hidden" },
  columns: 3,
  rows: 4,
  yearHeadingHeight: AppLineHeight.display + AppLayout.screenPadding * 2,
  heatmapDelayMs: 200,
  gap: AppLayout.screenPadding,
  tilePadding: AppLayout.compactGap,
  titleHeight: AppLineHeight.label,
  minimumTitleHeight: AppLineHeight.caption,
  minimumRowGap: AppLayout.compactGap,
  minimumDayHeight: AppFontSize.caption,
  dayTextRatio: 0.7,
  zoomDurationMs: 300,
  fadeInFraction: 0.5,
} as const;

export const YearCalendarCopy = {
  openMonth: "이 달의 내역을 봅니다",
  monthWithToday: (month: string, day: number) => `${month}, 오늘 ${day}일`,
} as const;
