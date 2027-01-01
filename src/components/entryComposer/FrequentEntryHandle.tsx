import { Pressable, StyleSheet, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import {
  FrequentEntryConfig as Config,
  FrequentEntryCopy as Copy,
} from "../../constants/frequentEntries";
import { SettingsGroupDesign as Design } from "../../constants/settingsGroupStyles";
import { Feather } from "../AppIcons";
import type { FrequentEntryDragState } from "./useFrequentEntryDrag";

export type SavedEntryControls = {
  drag: FrequentEntryDragState;
  index: number;
  count: number;
  editing: boolean;
  onHold: () => void;
  onRemove: () => void;
  onMove: (to: number) => void;
};

const actions = [
  { name: "increment" },
  { name: "decrement" },
  { name: "remove", label: Copy.delete },
];

export function FrequentEntryHandle({
  controls,
  summary,
}: {
  controls: SavedEntryControls;
  summary: string;
}) {
  const { drag, index, count, editing, onHold, onRemove, onMove } = controls;
  const colors = getAppColors();
  if (editing)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${Copy.remove}${Config.separator}${summary}`}
        style={styles.handle}
        onPress={onRemove}
      >
        <Feather name={Config.removeIcon} size={Design.iconSize} color={colors.expense} />
      </Pressable>
    );

  return (
    <View
      accessible
      accessibilityLabel={`${Copy.reorder}${Config.separator}${summary}`}
      accessibilityRole="adjustable"
      accessibilityHint={Copy.reorderHint}
      accessibilityValue={{ min: 1, now: index + 1, max: count }}
      accessibilityActions={actions}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === "decrement" && index > 0) onMove(index - 1);
        if (actionName === "increment" && index + 1 < count) onMove(index + 1);
        if (actionName === "remove") onRemove();
      }}
      {...drag.handle(index, onHold, onMove)}
      style={styles.handle}
    >
      <Feather
        name={Config.reorderIcon}
        size={Design.iconSize}
        color={drag.preview?.from === index ? colors.primary : colors.mutedStrongText}
      />
    </View>
  );
}

// Reserve the same width for the handle and trash button to keep the amounts aligned.
const styles = StyleSheet.create({
  handle: {
    paddingStart: Design.contentGap,
    paddingEnd: Design.horizontalPadding,
    justifyContent: "center",
  },
});
