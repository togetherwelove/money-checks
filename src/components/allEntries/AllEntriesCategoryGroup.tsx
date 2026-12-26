import { Pressable, Text, View } from "react-native";
import { AllEntriesFilterCopy, AllEntriesFilterDesign as Design } from "../../constants/allEntries";
import { getAllEntriesFilterStyles } from "../../constants/allEntriesFilterStyles";
import type { CategoryDefinition } from "../../types/category";
import type { LedgerEntryType } from "../../types/ledger";
import { useAppTheme } from "../../hooks/useAppTheme";
import { CategoryGridItem } from "../categorySelector/CategoryGridItem";

type Props = {
  categories: readonly CategoryDefinition[];
  onToggle: (id: string) => void;
  selectedCategoryIdSet: ReadonlySet<string>;
  type: LedgerEntryType;
};
export function AllEntriesCategoryGroup({
  categories,
  onToggle,
  selectedCategoryIdSet,
  type,
}: Props) {
  useAppTheme();
  const styles = getAllEntriesFilterStyles();
  const count = categories.filter((category) => selectedCategoryIdSet.has(category.id)).length;
  const columnCount = Design.categoryColumns;
  const rowCount = Math.ceil(categories.length / columnCount);
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          {type === "income"
            ? AllEntriesFilterCopy.incomeCategorySectionLabel
            : AllEntriesFilterCopy.expenseCategorySectionLabel}
        </Text>
        <Text style={styles.count}>
          {count}/{categories.length}
        </Text>
      </View>
      <View style={styles.grid}>
        {Array.from({ length: rowCount }, (_, rowIndex) => (
          <View key={rowIndex} style={styles.gridRow}>
            {Array.from({ length: columnCount }, (_, columnIndex) => {
              const category = categories[rowIndex * columnCount + columnIndex];
              if (!category) return <View key={columnIndex} style={styles.gridCell} />;
              const selected = selectedCategoryIdSet.has(category.id);
              return (
                <View key={category.id} style={styles.gridCell}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={category.label}
                    accessibilityState={{ checked: selected }}
                    onPress={() => onToggle(category.id)}
                    style={styles.gridButton}
                  >
                    <CategoryGridItem category={category} variant="filter" isActive={selected} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
