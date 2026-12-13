import { SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { AllEntriesCategoryGroup } from "./AllEntriesCategoryGroup";
import { AllEntriesPeriodFilter } from "./AllEntriesPeriodFilter";
import type { AllEntriesDateRange } from "../../constants/allEntries";
import { AllEntriesMemberFilter } from "./AllEntriesMemberFilter";
import type { useAllEntriesMembers } from "../../hooks/useAllEntriesMembers";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { NativeSelectionSheet } from "../NativeSelectionSheet";
import { AppScrollBehavior } from "../../constants/scroll";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  type AllEntriesEntryTypeFilter,
  AllEntriesEntryTypeFilterOptions,
  AllEntriesEntryTypeFilters,
  AllEntriesFilterCopy,
  AllEntriesFilterUi,
  formatAllEntriesApplyLabel,
} from "../../constants/allEntries";
import { getAllEntriesFilterStyles } from "../../constants/allEntriesFilterStyles";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { countAllEntriesFilters, pruneCategoryIdsForEntryType } from "../../lib/allEntriesFilters";
import type { CategoryDefinition } from "../../types/category";

type AllEntriesFilterSheetProps = {
  dateRange?: AllEntriesDateRange | null;
  memberOptions: ReturnType<typeof useAllEntriesMembers>;
  memberKeys: readonly string[];
  categories: readonly CategoryDefinition[];
  entryTypeFilter: AllEntriesEntryTypeFilter;
  onApply: (
    entryTypeFilter: AllEntriesEntryTypeFilter,
    selectedCategoryIds: readonly string[],
    dateRange: AllEntriesDateRange | null,
    memberKeys: readonly string[],
  ) => void;
  onClose: () => void;
  selectedCategoryIds: readonly string[];
};

export function AllEntriesFilterSheet({
  dateRange = null,
  memberOptions,
  memberKeys,
  categories,
  entryTypeFilter,
  onApply,
  onClose,
  selectedCategoryIds,
}: AllEntriesFilterSheetProps) {
  const [draftDateRange, setDraftDateRange] = useState(dateRange);
  const [draftEntryType, setDraftEntryType] = useState(entryTypeFilter);
  const [draftMemberKeys, setDraftMemberKeys] = useState(memberKeys);
  const styles = getStyles();
  const filterStyles = getAllEntriesFilterStyles();
  useAppTheme();
  const [draftCategoryIds, setDraftCategoryIds] = useState<string[]>([...selectedCategoryIds]);
  const selectedCategoryIdSet = useMemo(() => new Set(draftCategoryIds), [draftCategoryIds]);
  const expenseCategories = useMemo(
    () => categories.filter((category) => category.type === "expense"),
    [categories],
  );
  const incomeCategories = useMemo(
    () => categories.filter((category) => category.type === "income"),
    [categories],
  );
  // Keep report categories that are absent from the current category list when the type is unchanged.
  const appliedCategoryIds =
    draftEntryType === entryTypeFilter
      ? draftCategoryIds
      : pruneCategoryIdsForEntryType(categories, draftCategoryIds, draftEntryType);
  const filterCount = countAllEntriesFilters(
    draftEntryType,
    appliedCategoryIds,
    draftDateRange,
    draftMemberKeys,
  );

  const toggleCategory = (categoryId: string) => {
    setDraftCategoryIds((currentCategoryIds) =>
      currentCategoryIds.includes(categoryId)
        ? currentCategoryIds.filter((currentCategoryId) => currentCategoryId !== categoryId)
        : [...currentCategoryIds, categoryId],
    );
  };

  const resetDraftFilters = () => {
    setDraftMemberKeys([]);
    setDraftCategoryIds([]);
    setDraftDateRange(null);
    setDraftEntryType(AllEntriesEntryTypeFilters.all);
  };

  return (
    <NativeSelectionSheet
      isOpen
      onClose={onClose}
      title={AllEntriesFilterCopy.sheetTitle}
      action={{
        label: formatAllEntriesApplyLabel(filterCount),
        onPress: () => {
          onApply(draftEntryType, appliedCategoryIds, draftDateRange, draftMemberKeys);
          onClose();
        },
      }}
    >
      <ScrollView
        {...AppScrollBehavior}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AllEntriesPeriodFilter
          range={draftDateRange}
          onChange={setDraftDateRange}
          headingAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={AllEntriesFilterCopy.resetDraftAccessibilityLabel}
              onPress={resetDraftFilters}
              style={({ pressed }) => [styles.resetButton, pressed ? styles.pressed : null]}
            >
              <Text style={styles.resetLabel}>{AllEntriesFilterCopy.resetDraftLabel}</Text>
            </Pressable>
          }
        />
        <View style={filterStyles.section}>
          <Text accessibilityRole="header" style={filterStyles.title}>
            {AllEntriesFilterCopy.entryTypeLabel}
          </Text>
          <View style={filterStyles.typeOptions}>
            {AllEntriesEntryTypeFilterOptions.map(({ label, value }) => {
              const selected = draftEntryType === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDraftEntryType(value)}
                  style={[
                    filterStyles.option,
                    filterStyles.typeOption,
                    selected && filterStyles.selected,
                  ]}
                >
                  <Text style={[filterStyles.optionLabel, selected && filterStyles.selectedLabel]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <AllEntriesMemberFilter
          options={memberOptions}
          selectedKeys={draftMemberKeys}
          onToggle={(key) =>
            setDraftMemberKeys((keys) =>
              keys.includes(key) ? keys.filter((value) => value !== key) : [...keys, key],
            )
          }
        />
        <View style={styles.section}>
          {draftEntryType !== AllEntriesEntryTypeFilters.income && expenseCategories.length > 0 ? (
            <AllEntriesCategoryGroup
              categories={expenseCategories}
              onToggle={toggleCategory}
              selectedCategoryIdSet={selectedCategoryIdSet}
              title={AllEntriesFilterCopy.expenseCategorySectionLabel}
              type="expense"
            />
          ) : null}
          {draftEntryType !== AllEntriesEntryTypeFilters.expense && incomeCategories.length > 0 ? (
            <AllEntriesCategoryGroup
              categories={incomeCategories}
              onToggle={toggleCategory}
              selectedCategoryIdSet={selectedCategoryIdSet}
              title={AllEntriesFilterCopy.incomeCategorySectionLabel}
              type="income"
            />
          ) : null}
        </View>
      </ScrollView>
    </NativeSelectionSheet>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    scroll: { flex: 1 },
    resetButton: {
      justifyContent: "center",
      minHeight: AllEntriesFilterUi.filterButtonMinimumHeight,
      flexShrink: 0,
    },
    resetLabel: {
      color: getAppColors().primary,
      fontSize: AllEntriesFilterUi.resetLabelFontSize,
      fontWeight: "700",
    },
    scrollContent: {
      gap: SettingsGroupDesign.sectionGap,
      paddingTop: AppLayout.cardGap,
      paddingBottom: AppLayout.cardContentPadding,
      paddingHorizontal: AppLayout.cardContentPadding,
    },
    section: {
      gap: SettingsGroupDesign.sectionGap,
    },
    pressed: {
      opacity: 0.7,
    },
  }),
);
