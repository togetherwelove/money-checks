import { AppFontSize, AppLineHeight } from "./typography";
import { getAppColors } from "./colors";
import { createThemeValue } from "../lib/appTheme";
export const MonthlyInsightChartCopy = {
  loadFailed: "분석을 불러오지 못했어요.",
  refreshFailed: "최근 변경을 불러오지 못해 이전 분석을 표시하고 있어요.",
  retry: "다시 시도",
  swipeHint: "좌우로 넘겨 다른 달을 확인하세요.",
  expenseLabel: "지출",
  incomeLabel: "수입",
  previousMonth: "지난달",
  currentMonth: "이번달",
  previousPeriod: "이전 기간",
  currentPeriod: "이번 기간",
  comparisonGraph: "지출 비교 그래프",
  zoomIn: "확대",
  zoomOut: "축소",
  fullPeriodLabel: "전체 기간 비교",
  matchDaysLabel: "당일까지 비교",
  matchDaysHint: "당일까지의 구간을 확대해 이전 기간과 같은 일수로 비교해요.",
  fullPeriodHint: "그래프를 축소해 전체 기간을 보여줘요.",
  matchedPeriod: "같은 기간",
  expenseComparisonPrefix: (previous: string) => `${previous}보다\n`,
  futureExpenseComparison: "기간이 시작되면 비교해요.",
  noPreviousExpense: (previous: string) => `${previous} 지출이 없어요.`,
  sameExpense: (previous: string, matchedDays = false) =>
    matchedDays ? "지출이 같아요." : `${previous}과 같아요.`,
  lowerExpense: " 덜 썼어요.",
  higherExpense: " 더 썼어요.",
  expenseShareTitle: "지출 비중",
  incomeShareTitle: "수입 비중",
  shareByMember: "구성원별",
  otherShare: "그 외",
  shareSeparator: " · ",
  noExpenseShare: "이 기간에는 지출 내역이 없어요.",
  noIncomeShare: "이 기간에는 수입 내역이 없어요.",
  periodTrendTitle: "최근 6개 기간 지출/수입",
  trendTitle: "최근 6개월 지출/수입",
} as const;

export const ExpenseComparisonMotion = {
  full: 0,
  matched: 1,
  durationMs: 350,
  captionMidpoint: 0.5,
} as const;

export const MonthlyInsightChartLayout = {
  shareItemLimit: 5,
  shareLabelMinWidth: 64,
  sharePercentageWidth: 44, // 기본 본문 크기에서 99.9%까지 표시할 폭
  nativeTrendHeight: 200,
  trendLineHeight: 104,
  trendLineWidth: 2,
  trendPointRadius: 3,
  trendGridLineWidth: 1,
  trendYAxisLabelLineHeight: AppLineHeight.caption,
  trendYAxisLabelFontSize: AppFontSize.caption,
  trendYAxisGap: 4,
  trendYAxisLabelCount: 3,
  trendTooltipDurationMs: 4000,
  trendTooltipFadeMs: 160,
  trendTooltipPadding: 8,
  trendTooltipGap: 4,
  trendTooltipRadius: 8,
} as const;

export const MonthlyComparisonLayout = {
  chartMinWidth: 120,
  legendDotSize: 8,
  zoomIconSize: AppFontSize.body,
  amountFontSize: AppFontSize.display,
  amountLineHeight: AppLineHeight.display,
  bodyGap: 5,
  dividerHeight: 1,
  headerGap: 8,
  labelFontSize: AppFontSize.caption,
  labelLineHeight: AppLineHeight.caption,
  listGap: 0,
  previousFontSize: AppFontSize.caption,
  previousLineHeight: AppLineHeight.caption,
  railRadius: 999,
  railWidth: 4,
  rowGap: 10,
  rowPaddingHorizontal: 2,
  rowPaddingVertical: 10,
  sentenceFontSize: AppFontSize.body,
  sentenceLineHeight: AppLineHeight.body,
} as const;

export const ExpenseMountainLayout = {
  width: 320,
  height: 92,
  minimumHeight: 72,
  heightToWidthRatio: 0.45,
  inset: 4,
  lineWidth: 2,
  endpointRadius: 3,
  endpointGap: 2,
  revealDurationMs: 1400,
  endpointRevealStart: 0.98,
  previousOpacity: 0.2,
} as const;

export const getExpenseComparisonColors = createThemeValue(() => ({
  previous: getAppColors().neutralChart,
  current: getAppColors().expense,
}));
