import { getCashflowTotalStyles } from "../../constants/cashflowTotalStyles";
import { OneLineTextFitProps } from "../../constants/textLayout";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AllEntriesPeriodCopy as Copy,
  type AllEntriesEntryTypeFilter,
  AllEntriesFilterCopy,
  AllEntriesFilterUi,
} from "../../constants/allEntries";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { formatCurrency } from "../../utils/currency";
import { createThemeValue } from "../../lib/appTheme";
import { resolveDisplayCurrency } from "../../lib/currencyPreference";
import type { FilteredLedgerTotal } from "../../lib/filteredLedgerTotals";
import { Feather } from "../AppIcons";

export function AllEntriesTotals({
  summary,
  type,
  onReset,
}: {
  summary?: { totals: FilteredLedgerTotal[] | null; failed: boolean } | null;
  type: AllEntriesEntryTypeFilter;
  onReset: () => void;
}) {
  useAppTheme();
  const layout = getCashflowTotalStyles();
  const styles = getStyles();
  const totals =
    summary?.totals?.length === 0
      ? [{ currency: resolveDisplayCurrency(), expense: 0, income: 0 }]
      : summary?.totals;
  return (
    <View style={[layout.totalsCard, styles.card]}>
      <View style={styles.totals}>
        {totals ? (
          totals.map((total) => (
            <View key={total.currency} style={layout.totalRow}>
              {type !== "income" ? (
                <View style={layout.totalColumn}>
                  <Text style={layout.totalLabel}>{Copy.expense}</Text>
                  <Text
                    {...OneLineTextFitProps}
                    style={[layout.totalAmount, { color: getAppColors().expense }]}
                  >
                    {formatTotal(total.expense, total.currency)}
                  </Text>
                </View>
              ) : null}
              {type !== "expense" ? (
                <View style={layout.totalColumn}>
                  <Text style={layout.totalLabel}>{Copy.income}</Text>
                  <Text
                    {...OneLineTextFitProps}
                    style={[layout.totalAmount, { color: getAppColors().income }]}
                  >
                    {formatTotal(total.income, total.currency)}
                  </Text>
                </View>
              ) : null}
            </View>
          ))
        ) : (
          <Text style={layout.totalLabel}>{summary?.failed ? Copy.error : Copy.loading}</Text>
        )}
      </View>
      <Pressable
        accessibilityLabel={AllEntriesFilterCopy.resetAccessibilityLabel}
        accessibilityRole="button"
        onPress={onReset}
        style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}
      >
        <Feather
          color={getAppColors().primary}
          name="rotate-ccw"
          size={AllEntriesFilterUi.iconSize}
        />
        <Text style={styles.resetLabel}>{AllEntriesFilterCopy.resetLabel}</Text>
      </Pressable>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    card: { flexDirection: "row", alignItems: "center" },
    totals: { flex: 1, minWidth: 0, gap: AppLayout.cardGap },
    resetButton: {
      alignItems: "center",
      flexDirection: "row",
      gap: AppLayout.compactGap,
      minHeight: AllEntriesFilterUi.filterButtonMinimumHeight,
    },
    resetLabel: {
      color: getAppColors().primary,
      fontSize: AllEntriesFilterUi.resetLabelFontSize,
      fontWeight: "700",
    },
    pressed: { opacity: 0.7 },
  }),
);

const formatters = new Map<string, Intl.NumberFormat>();
function formatTotal(amount: number, currency: string): string {
  if (currency === resolveDisplayCurrency()) return formatCurrency(amount);
  let formatter = formatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("ko-KR", { style: "currency", currency });
    formatters.set(currency, formatter);
  }
  return formatter.format(amount);
}
