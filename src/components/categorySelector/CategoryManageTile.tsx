import { Animated, Pressable, StyleSheet, type GestureResponderEvent } from "react-native";
import {
  CategoryContextMenuCopy,
  CategoryCustomizerCopy,
  CategoryOrderCopy,
} from "../../constants/categoryCustomizer";
import { CategoryDragDesign, CategoryTileDesign } from "../../constants/categorySelector";
import { getAppColors } from "../../constants/colors";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type { CategoryGridPosition } from "../../lib/categoryGrid";
import type { CategoryDefinition } from "../../types/category";
import { CategoryGridItem } from "./CategoryGridItem";

const edit = { name: "edit", label: CategoryContextMenuCopy.editAction };
const remove = { name: "delete", label: CategoryCustomizerCopy.deleteAction };
const previous = { name: "previous", label: CategoryCustomizerCopy.movePreviousAction };
const next = { name: "next", label: CategoryCustomizerCopy.moveNextAction };
const actions = {
  single: [edit, remove],
  first: [edit, remove, next],
  middle: [edit, remove, previous, next],
  last: [edit, remove, previous],
};

type Props = {
  category: CategoryDefinition;
  index: number;
  count: number;
  cellSize: number;
  position: CategoryGridPosition;
  offset?: Animated.ValueXY;
  isSelected: boolean;
  disabled: boolean;
  editable: boolean;
  onPress: () => void;
  onHold: (index: number, event: GestureResponderEvent) => void;
  onMove: (from: number, to: number) => void;
  onEdit: (category: CategoryDefinition) => void;
  onDelete: (category: CategoryDefinition) => void;
};

export function CategoryManageTile({
  category,
  index,
  count,
  cellSize,
  position,
  offset,
  isSelected,
  disabled,
  editable,
  onPress,
  onHold,
  onMove,
  onEdit,
  onDelete,
}: Props) {
  useAppTheme();
  const styles = getStyles();
  const edge =
    count <= 1 ? "single" : index === 0 ? "first" : index === count - 1 ? "last" : "middle";

  return (
    <Animated.View
      style={[
        styles.tile,
        { width: cellSize, height: cellSize, left: position.x, top: position.y },
        offset && styles.lifted,
        offset && {
          transform: [...offset.getTranslateTransform(), { scale: CategoryDragDesign.liftScale }],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={category.label}
        accessibilityState={{ selected: isSelected, disabled }}
        accessibilityHint={editable ? CategoryOrderCopy.accessibilityHint : undefined}
        accessibilityActions={editable ? actions[edge] : undefined}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => {
          if (!editable) return;
          if (actionName === edit.name) onEdit(category);
          if (actionName === remove.name) onDelete(category);
          if (actionName === previous.name) onMove(index, index - 1);
          if (actionName === next.name) onMove(index, index + 1);
        }}
        disabled={disabled}
        delayLongPress={CategoryDragDesign.holdMs}
        onLongPress={editable ? (event) => onHold(index, event) : undefined}
        onPress={onPress}
        style={styles.fill}
      >
        <CategoryGridItem category={category} variant="entry" isActive={isSelected || !!offset} />
      </Pressable>
    </Animated.View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    tile: { position: "absolute" },
    fill: { flex: 1 },
    lifted: {
      zIndex: CategoryDragDesign.liftLayer,
      borderRadius: CategoryTileDesign.radius,
      backgroundColor: getAppColors().surface,
    },
  }),
);
