export const CalendarHeatmapModes = {
  highlight: "highlight",
  background: "background",
  off: "off",
} as const;

export type CalendarHeatmapMode = (typeof CalendarHeatmapModes)[keyof typeof CalendarHeatmapModes];
export type ExpenseMarker = typeof CalendarHeatmapModes.highlight | number;

export function canApplyCalendarHeatmap(mode: CalendarHeatmapMode, isPlusActive: boolean) {
  return mode !== CalendarHeatmapModes.background || isPlusActive;
}

export const CalendarHeatmapPreviewOnly = "배경형은 알뜰 plus에서 적용할 수 있어요.";

export const CalendarExpenseHighlightLimit = 3;
export const CalendarHeatmapLevelCount = 5;
export const formatCalendarHeatmapLevel = (level: number) => `지출 ${level}단계`;

export const CalendarHeatmapCopy = {
  highlight: {
    label: "큰 지출 강조",
    description: `한 달에 가장 많이 쓴 날을 최대 ${CalendarExpenseHighlightLimit}일까지 강조해요.`,
  },
  background: {
    label: "배경형",
    description: `하루 지출을 배경색 ${CalendarHeatmapLevelCount}단계로 표시해요.`,
  },
  off: { label: "끄기", description: "날짜와 금액만 표시해요." },
} as const satisfies Record<CalendarHeatmapMode, { label: string; description: string }>;

export const CalendarHeatmapOptions = Object.values(CalendarHeatmapModes);

export const CalendarHeatmapStorage = {
  key: "money-checks.settings.calendar-heatmap-mode",
  legacyEnabledKey: "money-checks.settings.calendar-heatmap-enabled",
  legacyDisabled: "false",
  retiredModes: ["dots", "chart", "circle", "bar"],
} as const;

// A Sunday-to-Saturday sample, independent of the open ledger and the current date.
export const CalendarHeatmapExample = {
  month: "2026-12",
  firstDay: 6,
  selectedDate: "",
  // Keep the five increasing expense levels together from Monday through Friday.
  backgroundExpenses: [0, 2000, 5000, 10000, 20000, 50000, 0],
  amounts: [
    { income: 0, expense: 0 },
    { income: 0, expense: 27000 },
    { income: 0, expense: 6500 },
    { income: 8000, expense: 12400 },
    { income: 0, expense: 2300 },
    { income: 0, expense: 73200 },
    { income: 9600, expense: 0 },
  ],
} as const;
