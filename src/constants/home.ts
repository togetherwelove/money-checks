import { AppFontSize, AppLineHeight } from "./typography";
export const HomeScreenCopy = {
  todayAction: "오늘",
  todayAccessibilityLabel: "오늘 날짜로 이동",
  previousMonth: "이전 달",
  nextMonth: "다음 달",
} as const;

export const HomeScreenUi = {
  monthTitleFontSize: AppFontSize.display,
  monthTitleLineHeight: AppLineHeight.display,
  transactionMinimumHeight: 160,
} as const;

export const MonthlySummaryUi = {
  contentGap: 6,
  labelFontSize: AppFontSize.caption,
  metricGap: 4,
  metricValueFontSize: AppFontSize.body,
  minimumRowWidth: 264,
  dateLabelFontSize: AppFontSize.caption,
  titleFontSize: AppFontSize.caption,
  verticalPadding: 4,
} as const;
