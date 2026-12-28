import {
  type MonthPage,
  buildMonthPageFromSummary,
} from "../../components/monthCalendarPager/monthCalendarPagerUtils";
import { type CalendarSummaryMode, CalendarSummaryModes } from "../../constants/calendarSummary";
import { AppMessages } from "../../constants/messages";
import type { InsightEntry, MonthlyInsights, MonthlyLedgerSummary } from "../../types/ledger";
import {
  addMonths,
  addDays,
  buildMonthlyLedger,
  formatMonthYear,
  getMonthKey,
  parseIsoDate,
  startOfMonth,
  toIsoDate,
} from "../../utils/calendar";
import { buildSelectedMonthSummaryRangeForMonth } from "../../utils/calendarSummaryRange";
import {
  buildMonthlyInsightsFromMonths,
  buildOverallInsights,
  buildPeriodInsights,
  getTrendMonths,
} from "../../utils/monthlyInsights";
import type { LedgerEntryCache } from "./ledgerEntryCache";
import { getMonthEntries } from "./ledgerEntryCache";
import type { ChartMonthData } from "./types";

const PAGE_WINDOW_MONTH_OFFSETS = [-1, 0, 1] as const;

export function getMonthlyLedgerFromCache(
  entryCache: LedgerEntryCache,
  targetMonth: Date,
): MonthlyLedgerSummary {
  const windowEntries = PAGE_WINDOW_MONTH_OFFSETS.flatMap((monthOffset) =>
    getMonthEntries(entryCache, addMonths(targetMonth, monthOffset)),
  );

  return buildMonthlyLedger(getMonthKey(targetMonth), windowEntries);
}

export function getMonthlyInsightsFromCache(
  entryCache: LedgerEntryCache,
  targetMonth: Date,
): MonthlyInsights {
  return buildMonthlyInsightsFromMonths(
    targetMonth,
    getMonthEntries(entryCache, targetMonth),
    getMonthEntries(entryCache, addMonths(targetMonth, -1)),
    getTrendMonths(targetMonth).map((month) => ({
      entries: getMonthEntries(entryCache, month),
      month,
    })),
  );
}

export function getMonthPageFromCache(
  entryCache: LedgerEntryCache,
  targetMonth: Date,
  fontScale = 1,
): MonthPage {
  const monthSummary = getMonthlyLedgerFromCache(entryCache, targetMonth);
  return buildMonthPageFromSummary(getMonthKey(targetMonth), monthSummary, fontScale);
}

export function getChartMonthDataFromCache(
  entryCache: LedgerEntryCache,
  targetMonth: Date,
  options?: {
    allEntries?: InsightEntry[];
    calendarSummaryBaseDay?: number | null;
    calendarSummaryMode?: CalendarSummaryMode;
  },
): ChartMonthData {
  if (options?.calendarSummaryMode === CalendarSummaryModes.all) {
    return {
      key: "all",
      monthlyInsights: buildOverallInsights(options.allEntries ?? []),
      monthlyLedger: getMonthlyLedgerFromCache(entryCache, targetMonth),
      scope: "all",
      title: `전체 ${AppMessages.chartScreenTitle}`,
    };
  }

  if (
    options?.calendarSummaryMode === CalendarSummaryModes.selectedMonth &&
    options.calendarSummaryBaseDay
  ) {
    const currentRange = buildSelectedMonthSummaryRangeForMonth(
      targetMonth,
      options.calendarSummaryBaseDay,
    );
    return {
      dateRange: { startDate: currentRange.startDate, endDate: currentRange.endDate },
      key: getMonthKey(targetMonth),
      monthlyInsights: getPeriodInsightsFromCache(
        entryCache,
        targetMonth,
        options.calendarSummaryBaseDay,
      ),
      monthlyLedger: getMonthlyLedgerFromCache(entryCache, targetMonth),
      scope: "periodic",
      title: `${currentRange.label} ${AppMessages.chartScreenTitle}`,
    };
  }

  return {
    dateRange: {
      startDate: toIsoDate(startOfMonth(targetMonth)),
      endDate: toIsoDate(addDays(addMonths(targetMonth, 1), -1)),
    },
    key: getMonthKey(targetMonth),
    monthlyInsights: getMonthlyInsightsFromCache(entryCache, targetMonth),
    monthlyLedger: getMonthlyLedgerFromCache(entryCache, targetMonth),
    scope: "periodic",
    title: `${formatMonthYear(targetMonth)} ${AppMessages.chartScreenTitle}`,
  };
}

function getPeriodInsightsFromCache(
  entryCache: LedgerEntryCache,
  targetMonth: Date,
  baseDay: number,
): MonthlyInsights {
  const currentRange = buildSelectedMonthSummaryRangeForMonth(targetMonth, baseDay);
  const previousRange = buildSelectedMonthSummaryRangeForMonth(addMonths(targetMonth, -1), baseDay);
  const trendPeriods = getTrendMonths(targetMonth).map((month) => {
    const range = buildSelectedMonthSummaryRangeForMonth(month, baseDay);
    const first = parseIsoDate(range.startDate);
    const last = parseIsoDate(range.endDate);
    const rows = getMonthEntries(entryCache, first);
    const covered =
      getMonthKey(first) === getMonthKey(last)
        ? rows
        : rows.concat(getMonthEntries(entryCache, last));
    return {
      entries: covered.filter((item) => item.date >= range.startDate && item.date <= range.endDate),
      label: formatCompactIsoDate(range.startDate),
      month: first,
    };
  });
  return buildPeriodInsights({
    currentRange,
    previousRange,
    currentLabel: currentRange.label,
    currentPeriodEntries: trendPeriods[trendPeriods.length - 1].entries,
    previousLabel: previousRange.label,
    previousPeriodEntries: trendPeriods[trendPeriods.length - 2].entries,
    trendPeriods,
  });
}

function formatCompactIsoDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return `${date.getMonth() + 1}.${date.getDate()}`;
}
