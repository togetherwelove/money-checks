import { StyleSheet, View } from "react-native";
import { HomeSheetCopy } from "../../constants/homeSheets";
import type { LedgerScreenState } from "../../hooks/useLedgerScreenState";
import { addMonths } from "../../utils/calendar";
import { AppNativeHeaderTitle } from "../AppNativeHeaderTitle";
import { IconActionButton } from "../IconActionButton";

type Props = Pick<
  LedgerScreenState,
  "currentChartMonth" | "visibleChartMonth" | "setVisibleChartMonth"
>;

export function ChartMonthTitle({
  currentChartMonth,
  visibleChartMonth,
  setVisibleChartMonth,
}: Props) {
  const title = <AppNativeHeaderTitle title={currentChartMonth.title} />;
  if (currentChartMonth.scope === "all") return title;
  return (
    <View style={styles.row}>
      <IconActionButton
        icon="chevron-left"
        accessibilityLabel={HomeSheetCopy.previousMonth}
        onPress={() => setVisibleChartMonth(addMonths(visibleChartMonth, -1))}
      />
      {title}
      <IconActionButton
        icon="chevron-right"
        accessibilityLabel={HomeSheetCopy.nextMonth}
        onPress={() => setVisibleChartMonth(addMonths(visibleChartMonth, 1))}
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center" } });
