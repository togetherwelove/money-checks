import type { LayoutRectangle } from "react-native";
import { BannerAdLayout } from "../constants/ads";
import { EntryAppendUi } from "../constants/entryAppend";
import { HomeScreenUi, MonthlySummaryUi } from "../constants/home";
import { AppLayout } from "../constants/layout";
import { homeFooterInset } from "../constants/menu";
import { ResponsiveLayout as Ui } from "../constants/responsiveLayout";
import { type PaneDivision, singlePanePadding } from "./windowDivision";

const minimumCalendarWidth = MonthlySummaryUi.minimumRowWidth + AppLayout.screenPadding * 2;
const bannerHeight = BannerAdLayout.height + AppLayout.compactGap;
const stackedCalendar = {
  width: "100%",
  maxWidth: Ui.calendarMaxWidth,
  alignSelf: "center",
} as const;

export function homeLayout(
  { width, height }: Pick<LayoutRectangle, "width" | "height">,
  division: PaneDivision | null,
  bottom: number,
  reservesBanner: boolean,
  suggestionHeight = 0,
) {
  const footer = homeFooterInset(bottom);
  const adHeight = reservesBanner ? bannerHeight : 0;
  const minListHeight = EntryAppendUi.minimumListHeight;
  const minimumWithSuggestion = footer + suggestionHeight + minListHeight;
  const transactionWidth =
    (reservesBanner ? BannerAdLayout.width : MonthlySummaryUi.minimumRowWidth) +
    AppLayout.dividerWidth;
  const minSplitWidth = minimumCalendarWidth + Ui.paneGap + transactionWidth;
  const split =
    width >= Ui.splitViewMinWidth ||
    (width >= minSplitWidth && (width > height || height <= Ui.compactHeight));

  if (
    division?.axis === "horizontal" &&
    division.first >= HomeScreenUi.transactionMinimumHeight &&
    division.second >= HomeScreenUi.transactionMinimumHeight + adHeight
  ) {
    return {
      columns: false,
      pinSuggestion: division.second - adHeight >= minimumWithSuggestion,
      gap: division.gap,
      calendar: { ...stackedCalendar, height: division.first },
      calendarLimit: division.first,
    };
  }
  const book =
    division?.axis === "vertical" &&
    division.first >= MonthlySummaryUi.minimumRowWidth &&
    division.second >= MonthlySummaryUi.minimumRowWidth;
  if (book || (!division && split)) {
    const columnWidth = book
      ? division.first
      : Math.min((width - Ui.paneGap) / 2, width - Ui.paneGap - transactionWidth);
    const calendarWidth = Math.min(columnWidth, Ui.calendarMaxWidth);
    return {
      columns: true,
      pinSuggestion: height - adHeight >= minimumWithSuggestion,
      gap: book ? division.gap : Ui.paneGap,
      calendar: {
        width: calendarWidth,
        // Keep the list beyond the hinge even when the first display is wider than the month.
        marginHorizontal: book ? (columnWidth - calendarWidth) / 2 : 0,
        marginBottom: footer,
      },
      calendarLimit: height - footer,
    };
  }

  // Keep a usable list and an independently reachable month in short, narrow windows.
  const padding = singlePanePadding(division);
  const paneHeight = height - (padding?.paddingTop ?? 0) - (padding?.paddingBottom ?? 0);
  const paneWidth = width - (padding?.paddingLeft ?? 0) - (padding?.paddingRight ?? 0);
  const available = paneHeight - (paneWidth >= BannerAdLayout.width ? adHeight : 0);
  // When even a single calendar row or entry would be covered, let the offer scroll.
  const pinSuggestion = available >= minimumWithSuggestion + minListHeight;
  const reserved = footer + (pinSuggestion ? suggestionHeight : 0);
  const calendarLimit = Math.max(
    0,
    (available - reserved) / 2,
    available - Math.max(HomeScreenUi.transactionMinimumHeight, reserved + minListHeight),
  );
  return {
    columns: false,
    pinSuggestion,
    gap: 0,
    padding,
    calendar: height > 0 ? { ...stackedCalendar, maxHeight: calendarLimit } : stackedCalendar,
    calendarLimit,
  };
}
