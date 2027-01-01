import { arrayMoveImmutable } from "array-move";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import {
  CategoryContextMenuCopy,
  CategoryCustomizerCopy as Copy,
  CategoryOrderCopy,
} from "../../constants/categoryCustomizer";
import {
  CATEGORY_PICKER_MIN_CELL_SIZE,
  CategoryDragDesign,
  CategoryTileDesign,
} from "../../constants/categorySelector";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import {
  categoryPreviewSlot,
  resolveCategoryGridHeight,
  resolveCategoryGridMetrics,
  resolveCategoryGridPosition,
} from "../../lib/categoryGrid";
import type { CategoryDefinition } from "../../types/category";
import { Feather } from "../AppIcons";
import { CategoryManageTile } from "./CategoryManageTile";
import { useCategoryDrag } from "./useCategoryDrag";

type Props = {
  items: readonly CategoryDefinition[];
  selectedCategoryId: string;
  disabled: boolean;
  editable: boolean;
  onSelect: (category: CategoryDefinition) => void;
  onEdit: (category?: CategoryDefinition) => void;
  onDelete: (category: CategoryDefinition) => void;
  onSaveOrder: (ids: string[]) => Promise<boolean>;
  onTurnOffAutomatic?: () => void;
  onDragChange?: (active: boolean) => void;
};

export function CategoryGrid({
  items,
  selectedCategoryId,
  disabled,
  editable,
  onSelect,
  onEdit,
  onDelete,
  onSaveOrder,
  onTurnOffAutomatic,
  onDragChange,
}: Props) {
  useAppTheme();
  const styles = getStyles();
  const [width, setWidth] = useState(0);
  const [pending, setPending] = useState<readonly CategoryDefinition[] | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const metrics = resolveCategoryGridMetrics(width, CATEGORY_PICKER_MIN_CELL_SIZE);
  const { cellSize, columns } = metrics;
  const categories = pending ?? items;
  const count = categories.length;
  const height = resolveCategoryGridHeight(count + 1, cellSize, columns);
  const addPosition = resolveCategoryGridPosition(count, cellSize, columns);
  const canEdit = editable && !disabled && !pending;

  async function move(from: number, to: number) {
    if (!canEdit || to < 0 || to >= count || from === to) return;
    if (onTurnOffAutomatic) return onTurnOffAutomatic();
    const next = arrayMoveImmutable(items, from, to);
    setPending(next);
    const saved = await onSaveOrder(next.map(({ id }) => id));
    if (!mounted.current) return;
    setPending(null);
    if (!saved) Alert.alert(Copy.saveError);
  }

  const drag = useCategoryDrag({
    items,
    metrics,
    disabled: !canEdit,
    automatic: Boolean(onTurnOffAutomatic),
    onDragChange,
    onMove: move,
    onHold(category) {
      Alert.alert(
        category.label,
        onTurnOffAutomatic ? CategoryOrderCopy.automaticMoveHint : CategoryOrderCopy.moveHint,
        [
          { text: Copy.cancelAction, style: "cancel" },
          { text: CategoryContextMenuCopy.editAction, onPress: () => onEdit(category) },
          { text: Copy.deleteAction, style: "destructive", onPress: () => onDelete(category) },
        ],
      );
    },
  });

  const { lifted } = drag;
  return (
    <View
      {...drag.handlers}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.grid, { height }]}
    >
      {categories.map((category, index) => {
        const moving = lifted?.from === index;
        const slot = lifted ? categoryPreviewSlot(index, lifted.from, lifted.to) : index;
        return (
          <CategoryManageTile
            key={category.id}
            category={category}
            index={index}
            count={count}
            cellSize={cellSize}
            position={resolveCategoryGridPosition(slot, cellSize, columns)}
            offset={moving ? lifted.offset : undefined}
            isSelected={selectedCategoryId === category.id}
            disabled={disabled}
            editable={canEdit}
            onPress={() => {
              if (drag.canSelect()) onSelect(category);
            }}
            onHold={drag.start}
            onMove={move}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        );
      })}
      <Pressable
        accessibilityLabel={Copy.addAccessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canEdit }}
        disabled={!canEdit}
        onPress={() => onEdit()}
        style={[
          styles.add,
          { left: addPosition.x, top: addPosition.y, width: cellSize, height: cellSize },
        ]}
      >
        <Feather name="plus" size={CategoryDragDesign.addIconSize} color={getAppColors().primary} />
      </Pressable>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    grid: { position: "relative", width: "100%" },
    add: {
      position: "absolute",
      borderStyle: "dashed",
      borderWidth: AppLayout.dividerWidth,
      borderColor: getAppColors().mutedStrongText,
      borderRadius: CategoryTileDesign.radius,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
