import { Animated, StyleSheet, Text } from "react-native";
import { getAppColors } from "../../constants/colors";
import { FixedColors } from "../../constants/fixedColors";
import {
  FrequentEntryConfig as Config,
  FrequentEntryCopy as Copy,
  FrequentEntryDrag as Drag,
} from "../../constants/frequentEntries";
import {
  getSettingsGroupStyles,
  SettingsGroupDesign as Design,
} from "../../constants/settingsGroupStyles";
import { OneLineTextFitProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { FrequentEntry } from "../../lib/frequentEntries";
import { formatCurrency } from "../../utils/calendar";
import { Feather } from "../AppIcons";
import { SettingsRow } from "../appSettings/SettingsRow";
import { FrequentEntryHandle, type SavedEntryControls } from "./FrequentEntryHandle";
import { frequentEntryShift } from "./frequentEntryPositions";

type Props = {
  entry: FrequentEntry;
  description?: string;
  onPress: () => void;
  controls?: SavedEntryControls;
};

export function FrequentEntryRow({ entry, description, onPress, controls }: Props) {
  useAppTheme();
  const colors = getAppColors();
  const label = entry.content || entry.category;
  const amount = `${entry.type === "income" ? "+" : "-"}${formatCurrency(entry.amount)}`;
  const detail = description ?? (entry.content ? entry.category : undefined);
  const summary = [label, detail, amount].filter(Boolean).join(Config.separator);
  const action = controls ? (controls.editing ? Copy.cancelRemove : Copy.use) : Copy.add;
  const row = (
    <SettingsRow
      label={label}
      labelProps={{ numberOfLines: 1 }}
      description={detail}
      accessibilityLabel={`${summary}${Config.separator}${action}`}
      accessibilityHint={controls && !controls.editing ? Copy.holdHint : undefined}
      rowStyle={controls ? styles.select : undefined}
      trailing={
        <>
          <Text {...OneLineTextFitProps} style={[getSettingsGroupStyles().value, styles.amount]}>
            {amount}
          </Text>
          {!controls && (
            <Feather name={Config.addRecentIcon} size={Design.iconSize} color={colors.primary} />
          )}
        </>
      }
      delayLongPress={Drag.holdMs}
      onLongPress={controls?.onHold}
      onPress={onPress}
    />
  );
  if (!controls) return row;
  const { index, drag } = controls;
  const preview = drag.preview;
  const moving = preview?.from === index;
  const translateY = moving
    ? preview.offset
    : preview &&
      frequentEntryShift(
        index,
        preview.from,
        preview.to,
        preview.height + StyleSheet.hairlineWidth,
      );
  return (
    <Animated.View
      onLayout={(event) => drag.measure(entry.id, event)}
      style={[
        styles.row,
        { backgroundColor: moving ? colors.surfaceStrong : colors.surface },
        moving && styles.lifted,
        !!translateY && { transform: [{ translateY }] },
      ]}
    >
      {row}
      <FrequentEntryHandle summary={summary} controls={controls} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  amount: { flexShrink: 0, maxWidth: Config.amountMaxWidth },
  select: { flex: 1, paddingEnd: 0, backgroundColor: FixedColors.transparent },
  lifted: { zIndex: Drag.liftLayer },
});
