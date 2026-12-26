import { type MenuAction, MenuView } from "../AppMenu";
import { getAppColors } from "../../constants/colors";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { Pressable, StyleSheet, View } from "react-native";
import {
  CategoryContextMenuCopy,
  CategoryCustomizerCopy,
} from "../../constants/categoryCustomizer";
import type { CategoryGridPosition } from "../../lib/categoryGrid";
import type { CategoryDefinition } from "../../types/category";
import { CategoryGridItem } from "./CategoryGridItem";

const edit = { name: "edit", label: CategoryContextMenuCopy.editAction };
const remove = { name: "delete", label: CategoryCustomizerCopy.deleteAction };
const getMenus = createThemeValue(() => {
  const { text, expense } = getAppColors();
  const editItem: MenuAction = {
    id: edit.name,
    title: edit.label,
    image: "pencil",
    imageColor: text,
  };
  const deleteItem: MenuAction = {
    id: remove.name,
    title: remove.label,
    image: "trash",
    imageColor: expense,
    attributes: { destructive: true },
  };
  return {
    all: { actions: [edit, remove], items: [editItem, deleteItem] },
    edit: { actions: [edit], items: [editItem] },
    remove: { actions: [remove], items: [deleteItem] },
  };
});

type Props = {
  category: CategoryDefinition;
  cellSize: number;
  position: CategoryGridPosition;
  isSelected: boolean;
  variant?: "entry" | "manage";
  disabled?: boolean;
  onPress: () => void;
  onEdit?: (category: CategoryDefinition) => void;
  onDelete?: (category: CategoryDefinition) => void;
};

function resolveMenu(canEdit: boolean, canDelete: boolean) {
  if (!canEdit && !canDelete) return;
  const menus = getMenus();
  if (canEdit && canDelete) return menus.all;
  return canEdit ? menus.edit : menus.remove;
}

export function CategoryManageTile({
  category,
  cellSize,
  position,
  isSelected,
  variant = "manage",
  disabled = false,
  onPress,
  onEdit,
  onDelete,
}: Props) {
  useAppTheme();
  const menu = disabled ? undefined : resolveMenu(Boolean(onEdit), Boolean(onDelete));
  function handleAction(name: string) {
    if (!menu) return;
    if (name === edit.name) onEdit?.(category);
    if (name === remove.name) onDelete?.(category);
  }
  const content = (
    <View pointerEvents="none" style={styles.fill}>
      <CategoryGridItem category={category} variant={variant} isActive={isSelected} />
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={category.label}
      accessibilityState={{ selected: isSelected, disabled }}
      accessibilityActions={menu?.actions}
      onAccessibilityAction={
        menu ? ({ nativeEvent }) => handleAction(nativeEvent.actionName) : undefined
      }
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.tile,
        { width: cellSize, height: cellSize, left: position.x, top: position.y },
      ]}
    >
      {menu ? (
        <MenuView
          style={styles.fill}
          actions={menu.items}
          shouldOpenOnLongPress
          onPressAction={({ nativeEvent }) => handleAction(nativeEvent.event)}
        >
          {content}
        </MenuView>
      ) : (
        content
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({ tile: { position: "absolute" }, fill: { flex: 1 } });
