export const AppFontSize = {
  caption: 12,
  body: 14,
  label: 16,
  title: 20,
  display: 24,
} as const;

export const AppLineHeight = {
  caption: 18,
  body: 20,
  label: 24,
  title: 28,
  display: 32,
} as const;

export const EntryHintTypography = {
  fontSize: 13,
  lineHeight: AppLineHeight.caption,
} as const;

export const CalendarAmountTypography = {
  fontSize: 11,
  lineHeight: 13,
  minimumFontSize: 8,
} as const;

export const CalendarYearTypography = {
  fontSize: 28,
  lineHeight: 36,
} as const;
