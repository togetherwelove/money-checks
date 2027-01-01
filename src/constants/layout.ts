const SCREEN_PADDING = 8;
const COMPACT_GAP = 4;
const SECTION_TITLE_GAP = 8;

// The parent owns the page inset. A heading shares both edges with its content.
export const SectionLayout = {
  horizontalPadding: 16,
  titleGap: SECTION_TITLE_GAP,
  group: { alignSelf: "stretch", minWidth: 0, gap: SECTION_TITLE_GAP },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SECTION_TITLE_GAP,
  },
} as const;

export const AppLayout = {
  minimumTouchSize: 44,
  compactGap: COMPACT_GAP,
  dividerWidth: 1,
  groupRadius: 8,
  screenPadding: SCREEN_PADDING,
  screenTopPadding: COMPACT_GAP,
  cardRadius: 12,
  cardGap: 10,
  cardContentPadding: 14,
  summaryCardMinWidth: 148,
  calendarCellRadius: 16,
  calendarGap: 0,
  chartPageBottomPadding: 24,
  listItemGap: 8,
  pageContentMaxWidth: 720,
} as const;

export const AppScreenTitleUi = {
  selectorIconSize: 18,
} as const;
