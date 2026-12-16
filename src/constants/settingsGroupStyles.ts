import { AppFontSize, AppLineHeight } from "./typography";
import { ResponsivePageContentStyle, SettingValueActionStyle } from "./uiStyles";
import { NotificationBadgeUi } from "./notificationBadges";
import { MenuDesign } from "./menuDesign";
import { StyleSheet } from "react-native";
import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";

const GROUP_RADIUS = 28;
const GROUP_BORDER_WIDTH = 1;
const SINGLE_LINE_HEIGHT = GROUP_RADIUS * 2;
const SINGLE_LINE_CONTENT_HEIGHT = SINGLE_LINE_HEIGHT - GROUP_BORDER_WIDTH * 2;
const INPUT_HEIGHT = 36;
const SINGLE_LINE_VERTICAL_PADDING = (SINGLE_LINE_CONTENT_HEIGHT - INPUT_HEIGHT) / 2;

export const SettingsGroupDesign = {
  radius: GROUP_RADIUS,
  singleLineHeight: SINGLE_LINE_HEIGHT,
  singleLineFieldVerticalPadding: SINGLE_LINE_VERTICAL_PADDING,
  rowVerticalPadding: SINGLE_LINE_VERTICAL_PADDING,
  pageTopPadding: 16,
  pageBottomPadding: 24,
  fieldMinHeight: INPUT_HEIGHT,
  multilineMinHeight: 112,
  compactValueFontSize: AppFontSize.body,
  borderWidth: GROUP_BORDER_WIDTH,
  horizontalPadding: 18,
  verticalPadding: 16,
  rowMinHeight: SINGLE_LINE_CONTENT_HEIGHT,
  disabledOpacity: 0.64,
  iconSize: 22,
  contentGap: 14,
  textGap: 4,
  sectionGap: 28,
  titleGap: 8,
  countFontSize: AppFontSize.caption,
  countLineHeight: AppLineHeight.caption,
  labelFontSize: AppFontSize.label,
  labelLineHeight: AppLineHeight.label,
  descriptionFontSize: AppFontSize.body,
  descriptionLineHeight: AppLineHeight.body,
} as const;

export const getSettingsGroupStyles = createThemeValue(() => {
  const divider = { height: StyleSheet.hairlineWidth, backgroundColor: getAppColors().border };
  const inlineRow = {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: SettingsGroupDesign.rowMinHeight,
    paddingVertical: SettingsGroupDesign.rowVerticalPadding,
    gap: SettingsGroupDesign.contentGap,
  } as const;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: getAppColors().screenBackground },
    pageStretch: { flexGrow: 1 },
    page: {
      ...ResponsivePageContentStyle,
      paddingHorizontal: MenuDesign.horizontalPadding,
      paddingTop: SettingsGroupDesign.pageTopPadding,
      paddingBottom: SettingsGroupDesign.pageBottomPadding,
    },
    section: { gap: SettingsGroupDesign.titleGap, alignSelf: "stretch", minWidth: 0 },
    sections: { gap: SettingsGroupDesign.sectionGap },
    linkRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
      columnGap: SettingsGroupDesign.contentGap,
      rowGap: SettingsGroupDesign.titleGap,
    },
    count: {
      color: getAppColors().mutedStrongText,
      fontSize: SettingsGroupDesign.countFontSize,
      includeFontPadding: false,
      lineHeight: SettingsGroupDesign.countLineHeight,
    },
    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SettingsGroupDesign.titleGap,
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
    },
    listInset: { paddingHorizontal: SettingsGroupDesign.horizontalPadding },
    heading: {
      color: getAppColors().mutedText,
      fontSize: SettingsGroupDesign.labelFontSize,
      lineHeight: SettingsGroupDesign.labelLineHeight,
      flexShrink: 1,
    },
    card: {
      backgroundColor: getAppColors().surface,
      borderColor: getAppColors().border,
      borderWidth: SettingsGroupDesign.borderWidth,
      borderRadius: SettingsGroupDesign.radius,
      overflow: "hidden",
    },
    singleLineField: {
      minHeight: SettingsGroupDesign.rowMinHeight,
      justifyContent: "center",
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
      paddingVertical: SettingsGroupDesign.singleLineFieldVerticalPadding,
    },
    innerDivider: divider,
    divider: { ...divider, marginStart: SettingsGroupDesign.horizontalPadding },
    body: {
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
      paddingVertical: SettingsGroupDesign.verticalPadding,
      gap: SettingsGroupDesign.contentGap,
    },
    field: {
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
      paddingVertical: SettingsGroupDesign.verticalPadding,
      gap: SettingsGroupDesign.textGap,
    },
    singleLineInput: {
      color: getAppColors().text,
      fontSize: SettingsGroupDesign.labelFontSize,
      minHeight: SettingsGroupDesign.fieldMinHeight,
      paddingHorizontal: 0,
      paddingVertical: 0,
      borderWidth: 0,
      textAlign: "left",
    },
    inputUnderline: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: getAppColors().border,
    },
    accessoryLabel: { flexShrink: 1 },
    labelRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: SettingsGroupDesign.textGap,
    },
    content: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: SettingsGroupDesign.textGap },
    valueRow: { flexWrap: "wrap", rowGap: SettingsGroupDesign.textGap },
    valueAction: { ...SettingValueActionStyle, flexShrink: 1, minWidth: 0, marginStart: "auto" },
    value: {
      flexShrink: 1,
      color: getAppColors().mutedText,
      fontSize: SettingsGroupDesign.labelFontSize,
      lineHeight: SettingsGroupDesign.labelLineHeight,
      textAlign: "right",
    },
    input: {
      color: getAppColors().text,
      backgroundColor: getAppColors().surface,
      fontSize: SettingsGroupDesign.labelFontSize,
      lineHeight: SettingsGroupDesign.labelLineHeight,
      minHeight: SettingsGroupDesign.fieldMinHeight,
      paddingHorizontal: 0,
      paddingVertical: 0,
      borderWidth: 0,
    },
    pressed: { backgroundColor: getAppColors().surfaceMuted },
    disabled: { opacity: SettingsGroupDesign.disabledOpacity },
    selectedLabel: { color: getAppColors().primary },
    destructive: { color: getAppColors().expense },
    inlineRow,
    row: {
      ...inlineRow,
      backgroundColor: getAppColors().surface,
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
    },
    label: {
      color: getAppColors().text,
      fontSize: SettingsGroupDesign.labelFontSize,
      lineHeight: SettingsGroupDesign.labelLineHeight,
      fontWeight: "400",
    },
    caption: {
      color: getAppColors().mutedText,
      fontSize: SettingsGroupDesign.descriptionFontSize,
      lineHeight: SettingsGroupDesign.descriptionLineHeight,
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
      textAlign: "left",
    },
    description: {
      color: getAppColors().mutedText,
      fontSize: SettingsGroupDesign.descriptionFontSize,
      lineHeight: SettingsGroupDesign.descriptionLineHeight,
    },
    buttonContent: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "stretch",
      gap: SettingsGroupDesign.contentGap,
    },
    iconSlot: {
      width: SettingsGroupDesign.iconSize,
      alignItems: "center",
      justifyContent: "center",
    },
    notificationDot: {
      width: NotificationBadgeUi.bookSwitcherDotSize,
      height: NotificationBadgeUi.bookSwitcherDotSize,
      borderRadius: NotificationBadgeUi.bookSwitcherDotSize / 2,
      backgroundColor: getAppColors().expense,
    },
  });
});
