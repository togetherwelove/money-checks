import { HeaderActionUi } from "./headerActions";
import { AppLayout } from "./layout";
import { ResponsiveLayout } from "./responsiveLayout";
import { AppTextScale, resolveTextScale } from "./textLayout";
import { AppFontSize, AppLineHeight } from "./typography";

const YEAR_BUTTON_VERTICAL_PADDING = AppLayout.compactGap;
const IOS_YEAR_LABEL_WIDTH = 76;

export const HomeScreenCopy = {
  openYearCalendar: (year: string) => `${year} 연간 달력 보기`,
} as const;

export const HomeScreenUi = {
  iosYearButtonFrame: (fontScale: number) => ({
    width:
      Math.ceil(
        IOS_YEAR_LABEL_WIDTH * Math.max(1, resolveTextScale(fontScale, AppTextScale.compact)),
      ) +
      AppLayout.cardContentPadding * 2,
    height: HeaderActionUi.buttonSize,
  }),
  yearButtonFrame: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    minHeight: HeaderActionUi.buttonSize,
  },
  androidYearButtonTouchHeight: 48,
  androidYearButtonHeight: (fontScale: number) =>
    Math.max(
      HeaderActionUi.buttonSize,
      Math.ceil(AppLineHeight.label * fontScale) + YEAR_BUTTON_VERTICAL_PADDING * 2,
    ),
  yearButtonPadding: {
    start: AppLayout.screenPadding,
    end: AppLayout.cardContentPadding,
    top: YEAR_BUTTON_VERTICAL_PADDING,
    bottom: YEAR_BUTTON_VERTICAL_PADDING,
  },
  yearButtonLabel: { fontSize: AppFontSize.label, fontWeight: "600" },
  monthTitleFontSize: AppFontSize.display,
  monthTitleLineHeight: AppLineHeight.display,
  transactionMinimumHeight: ResponsiveLayout.minimumPaneHeight,
} as const;

export const MonthlySummaryUi = {
  contentGap: 6,
  labelFontSize: AppFontSize.caption,
  metricGap: 4,
  metricValueFontSize: AppFontSize.body,
  minimumRowWidth: 264,
  titleFontSize: AppFontSize.caption,
  verticalPadding: 4,
} as const;
