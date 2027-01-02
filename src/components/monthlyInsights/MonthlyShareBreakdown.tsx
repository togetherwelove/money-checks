import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from "react-native";
import type {
  OpenReportCategoryEntries,
  OpenReportMemberEntries,
} from "../../constants/allEntries";
import { getAppChartColors, getAppColors } from "../../constants/colors";
import { AppLayout, SectionLayout } from "../../constants/layout";
import {
  MonthlyInsightChartCopy as Copy,
  MonthlyInsightChartLayout,
} from "../../constants/monthlyInsightCharts";
import {
  CompactTextProps,
  OneLineTextFitProps,
  resolveTextScale,
} from "../../constants/textLayout";
import { AppFontSize } from "../../constants/typography";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { getCardTitleTextStyle, getSupportingTextStyle } from "../../constants/uiStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type {
  LedgerEntryType,
  MonthlyCategoryBreakdown,
  MonthlyMemberBreakdown,
} from "../../types/ledger";
import { formatCurrency } from "../../utils/calendar";
import { monthlyShareBreakdown, type ShareRow } from "../../utils/monthlyShareBreakdown";
import { Feather } from "../AppIcons";

const shareFormatter = new Intl.NumberFormat("ko-KR", {
  style: "percent",
  maximumFractionDigits: 1,
});

export function MonthlyShareBreakdown({
  categories,
  members,
  entryType,
  onOpenCategories,
  onOpenMembers,
}: {
  categories: MonthlyCategoryBreakdown[];
  members: MonthlyMemberBreakdown[];
  entryType: LedgerEntryType;
  onOpenCategories?: OpenReportCategoryEntries;
  onOpenMembers?: OpenReportMemberEntries;
}) {
  useAppTheme();
  const styles = getStyles();
  const { fontScale } = useWindowDimensions();
  const percentageStyle = useMemo(
    () => ({
      ...styles.details,
      flexShrink: 0,
      width: Math.ceil(
        MonthlyInsightChartLayout.sharePercentageWidth *
          resolveTextScale(fontScale, CompactTextProps.maxFontSizeMultiplier),
      ),
    }),
    [fontScale, styles],
  );
  const [byMember, setByMember] = useState(entryType === "income");
  const chartColors = getAppChartColors();
  const title = entryType === "expense" ? Copy.expenseShareTitle : Copy.incomeShareTitle;
  const [expanded, setExpanded] = useState(false);
  const { rows, total } = useMemo(
    () => monthlyShareBreakdown(categories, members, byMember),
    [categories, members, byMember],
  );
  const other = rows.at(-1)?.children;

  function openEntries({ filters }: ShareRow) {
    if (!filters.length) return;
    if (!byMember && onOpenCategories) return () => onOpenCategories(filters, entryType);
    if (byMember && onOpenMembers) {
      return () =>
        onOpenMembers(
          filters.map(({ id, label }) => ({ key: id, label })),
          entryType,
        );
    }
  }

  const segments = rows.map((row, index) => ({
    row,
    color: row.children ? getAppColors().mutedStrongText : chartColors[index % chartColors.length],
    onPress: openEntries(row),
  }));

  function renderRow(row: ShareRow, color?: string, onPress = openEntries(row)) {
    const toggle = row.children !== undefined;
    const action = toggle ? () => setExpanded((current) => !current) : onPress;
    const Row = action ? Pressable : View;
    return (
      <Row
        key={row.key}
        accessibilityRole={action ? "button" : undefined}
        accessibilityState={toggle ? { expanded } : undefined}
        onPress={action}
        style={styles.legendRow}
      >
        <View style={styles.legendLabel}>
          {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
          <Text style={color ? styles.label : styles.childLabel}>{row.label}</Text>
        </View>
        <View style={styles.values}>
          <Text {...OneLineTextFitProps} style={styles.amount}>
            {formatCurrency(row.amount)}
          </Text>
          <Text {...CompactTextProps} style={styles.details}>
            {Copy.shareSeparator}
          </Text>
          <Text {...OneLineTextFitProps} style={percentageStyle}>
            {shareFormatter.format(row.amount / total)}
          </Text>
          <View style={styles.chevron}>
            {action ? (
              <Feather
                name={toggle ? (expanded ? "chevron-up" : "chevron-down") : "chevron-right"}
                size={SettingsGroupDesign.chevronSize}
                color={getAppColors().mutedStrongText}
              />
            ) : null}
          </View>
        </View>
      </Row>
    );
  }

  return (
    <View style={SectionLayout.group}>
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
        <View style={styles.toggleLabel}>
          <Text style={styles.details}>{Copy.shareByMember}</Text>
          <Switch
            accessibilityLabel={`${title}, ${Copy.shareByMember}`}
            {...getSwitchAppearance()}
            value={byMember}
            onValueChange={(value) => {
              setByMember(value);
              setExpanded(false);
            }}
          />
        </View>
      </View>
      {rows.length ? (
        <View style={styles.breakdown}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.track}
          >
            {segments.map(({ row: { key, amount }, color, onPress }) => (
              <Pressable
                key={key}
                disabled={!onPress}
                onPress={onPress}
                style={{
                  flex: amount / total,
                  backgroundColor: color,
                  borderRadius: AppLayout.dividerWidth * 2,
                }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {segments.map(({ row, color, onPress }) => renderRow(row, color, onPress))}
            {expanded && other ? (
              <View style={styles.children}>{other.map((item) => renderRow(item))}</View>
            ) : null}
          </View>
        </View>
      ) : (
        <Text style={getSupportingTextStyle()}>
          {entryType === "expense" ? Copy.noExpenseShare : Copy.noIncomeShare}
        </Text>
      )}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    breakdown: { gap: AppLayout.cardContentPadding },
    headingRow: { ...SectionLayout.headingRow, minHeight: AppLayout.minimumTouchSize },
    heading: getCardTitleTextStyle(),
    toggleLabel: { flexDirection: "row", alignItems: "center", gap: AppLayout.compactGap },
    legend: { gap: AppLayout.compactGap },
    children: {
      marginStart: AppLayout.listItemGap / 2,
      borderStartWidth: StyleSheet.hairlineWidth,
      borderColor: getAppColors().border,
      paddingStart: SectionLayout.horizontalPadding,
      gap: AppLayout.compactGap,
    },
    childLabel: {
      flexShrink: 1,
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      fontWeight: "500",
    },
    legendLabel: {
      flexBasis: MonthlyInsightChartLayout.shareLabelMinWidth,
      flexGrow: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.compactGap,
    },
    dot: {
      width: AppLayout.listItemGap,
      height: AppLayout.listItemGap,
      borderRadius: AppLayout.groupRadius,
    },
    legendRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignContent: "center",
      alignItems: "center",
      justifyContent: "flex-end",
      columnGap: AppLayout.cardGap,
      rowGap: AppLayout.compactGap,
      minHeight: AppLayout.minimumTouchSize,
    },
    label: {
      flexShrink: 1,
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      fontWeight: "600",
    },
    values: { flexDirection: "row", alignItems: "baseline", flexShrink: 1 },
    chevron: {
      width: SettingsGroupDesign.chevronSize,
      marginStart: AppLayout.cardGap,
      alignSelf: "center",
    },
    amount: {
      flexShrink: 1,
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
      textAlign: "right",
    },
    details: {
      fontWeight: "400",
      textAlign: "right",
      color: getAppColors().mutedText,
      fontSize: AppFontSize.body,
      fontVariant: ["tabular-nums"],
    },
    track: {
      flexDirection: "row",
      gap: AppLayout.dividerWidth * 2,
      height: AppLayout.cardContentPadding,
    },
  }),
);
