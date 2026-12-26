import type { AllEntriesDateRange, ReportCategory, ReportMember } from "../../constants/allEntries";
import { createThemeValue } from "../../lib/appTheme";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { useAppTheme } from "../../hooks/useAppTheme";
import { AppScrollBehavior } from "../../constants/scroll";
import { Feather } from "../AppIcons";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import {
  type AllEntriesEntryTypeFilter,
  AllEntriesEntryTypeFilters,
  AllEntriesFilterCopy,
  AllEntriesFilterUi,
  formatAllEntriesEntryTypeFilterLabel,
} from "../../constants/allEntries";
import { getAppColors } from "../../constants/colors";
import { HeaderActionUi } from "../../constants/headerActions";
import { EntrySearchHeader } from "./EntrySearchHeader";
import { AppLayout } from "../../constants/layout";
import { getFormInputTextStyle } from "../../constants/uiStyles";
import type { CategoryDefinition } from "../../types/category";
import { countAllEntriesFilters } from "../../lib/allEntriesFilters";

type AllEntriesFilterBarProps = {
  dateRange?: AllEntriesDateRange | null;
  onRemoveDateRange?: () => void;
  categories: readonly CategoryDefinition[];
  reportCategories?: ReportCategory[];
  members?: readonly ReportMember[];
  memberKeys: readonly string[];
  onRemoveMember: (key: string) => void;
  entryTypeFilter: AllEntriesEntryTypeFilter;
  onChangeSearchQuery: (searchQuery: string) => void;
  onCloseSearch?: () => void;
  onOpenFilter: () => void;
  onRemoveCategory: (categoryId: string) => void;
  onRemoveEntryType: () => void;
  searchQuery: string;
  selectedCategoryIds: readonly string[];
};

export function AllEntriesFilterBar({
  dateRange,
  onRemoveDateRange,
  categories,
  reportCategories,
  members,
  memberKeys,
  onRemoveMember,
  entryTypeFilter,
  onChangeSearchQuery,
  onCloseSearch,
  onOpenFilter,
  onRemoveCategory,
  onRemoveEntryType,
  searchQuery,
  selectedCategoryIds,
}: AllEntriesFilterBarProps) {
  const styles = getStyles();
  useAppTheme();
  const filterCount = countAllEntriesFilters(
    entryTypeFilter,
    selectedCategoryIds,
    dateRange,
    memberKeys,
  );
  const categoryLabelById = useMemo(
    () =>
      new Map(
        [...(reportCategories ?? []), ...categories].map((category) => [
          category.id,
          category.label,
        ]),
      ),
    [categories, reportCategories],
  );

  const filterButton = (
    <Pressable
      {...tutorialTargets.filter}
      accessibilityLabel={AllEntriesFilterCopy.filterAccessibilityLabel}
      accessibilityRole="button"
      onPress={onOpenFilter}
      style={({ pressed }) => [
        onCloseSearch ? styles.filterIcon : styles.filterButton,
        pressed && styles.pressed,
      ]}
    >
      <Feather
        color={getAppColors().text}
        name="sliders"
        size={onCloseSearch ? HeaderActionUi.iconSize : AllEntriesFilterUi.iconSize}
      />
      {!onCloseSearch && (
        <Text style={styles.filterButtonLabel}>{AllEntriesFilterCopy.filterLabel}</Text>
      )}
      {filterCount > 0 ? (
        <View style={[styles.filterBadge, onCloseSearch && styles.filterIconBadge]}>
          <Text style={styles.filterBadgeLabel}>{filterCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      {onCloseSearch ? (
        <EntrySearchHeader
          value={searchQuery}
          onChangeText={onChangeSearchQuery}
          onClose={onCloseSearch}
          filterButton={filterButton}
        />
      ) : (
        <View {...tutorialTargets.search} style={styles.searchRow}>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            onChangeText={onChangeSearchQuery}
            placeholder={AllEntriesFilterCopy.searchPlaceholder}
            returnKeyType="search"
            style={styles.searchInput}
            value={searchQuery}
          />
          {filterButton}
        </View>
      )}

      {filterCount > 0 ? (
        <View style={styles.activeFilterRow}>
          <ScrollView
            {...AppScrollBehavior}
            contentContainerStyle={styles.activeFilterContent}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.activeFilterList}
          >
            {members?.map(({ key, label }) =>
              memberKeys.includes(key) ? (
                <ActiveFilterChip
                  key={key}
                  label={`${AllEntriesFilterCopy.memberLabel} · ${label}`}
                  onRemove={() => onRemoveMember(key)}
                />
              ) : null,
            )}
            {dateRange ? (
              <ActiveFilterChip
                label={`${dateRange.startDate} ~ ${dateRange.endDate}`}
                onRemove={() => onRemoveDateRange?.()}
              />
            ) : null}
            {entryTypeFilter !== AllEntriesEntryTypeFilters.all ? (
              <ActiveFilterChip
                label={formatAllEntriesEntryTypeFilterLabel(entryTypeFilter)}
                onRemove={onRemoveEntryType}
              />
            ) : null}
            {selectedCategoryIds.map((categoryId) => {
              const categoryLabel = categoryLabelById.get(categoryId);
              return categoryLabel ? (
                <ActiveFilterChip
                  key={categoryId}
                  label={categoryLabel}
                  onRemove={() => onRemoveCategory(categoryId)}
                />
              ) : null;
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

function ActiveFilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const styles = getStyles();
  useAppTheme();
  return (
    <Pressable
      accessibilityLabel={`${label} ${AllEntriesFilterCopy.removeFilterAccessibilitySuffix}`}
      accessibilityRole="button"
      onPress={onRemove}
      style={({ pressed }) => [styles.filterChipTarget, pressed && styles.pressed]}
    >
      <View style={styles.activeFilterChip}>
        <Text numberOfLines={1} style={styles.activeFilterChipLabel}>
          {label}
        </Text>
        <Feather
          color={getAppColors().primary}
          name="x"
          size={AllEntriesFilterUi.activeFilterChipIconSize}
        />
      </View>
    </Pressable>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    container: {
      alignItems: "flex-start",
      gap: AppLayout.compactGap,
    },
    searchRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: AppLayout.compactGap,
    },
    searchInput: {
      ...getFormInputTextStyle(),
      flex: 1,
      minWidth: 0,
    },
    filterIcon: {
      alignItems: "center",
      justifyContent: "center",
      width: HeaderActionUi.buttonSize,
      height: HeaderActionUi.buttonSize,
    },
    filterIconBadge: {
      position: "absolute",
      top: 0,
      right: 0,
    },
    filterButton: {
      alignItems: "center",
      alignSelf: "stretch",
      backgroundColor: getFormInputTextStyle().backgroundColor,
      borderColor: getFormInputTextStyle().borderColor,
      borderRadius: getFormInputTextStyle().borderRadius,
      borderWidth: getFormInputTextStyle().borderWidth,
      flexDirection: "row",
      gap: AppLayout.compactGap,
      justifyContent: "center",
      minHeight: getFormInputTextStyle().minHeight,
      paddingHorizontal: getFormInputTextStyle().paddingHorizontal,
      paddingVertical: getFormInputTextStyle().paddingVertical,
    },
    filterButtonLabel: {
      color: getAppColors().primary,
      fontSize: getFormInputTextStyle().fontSize,
      fontWeight: getFormInputTextStyle().fontWeight,
      lineHeight: getFormInputTextStyle().lineHeight,
    },
    filterBadge: {
      alignItems: "center",
      backgroundColor: getAppColors().primary,
      borderRadius: AllEntriesFilterUi.badgeMinimumSize / 2,
      justifyContent: "center",
      minHeight: AllEntriesFilterUi.badgeMinimumSize,
      minWidth: AllEntriesFilterUi.badgeMinimumSize,
      paddingHorizontal: AppLayout.compactGap,
    },
    filterBadgeLabel: {
      color: getAppColors().onPrimary,
      fontSize: AllEntriesFilterUi.badgeFontSize,
      fontWeight: "800",
    },
    activeFilterList: {
      flexGrow: 0,
      flexShrink: 1,
      maxWidth: "100%",
    },
    activeFilterRow: {
      alignItems: "center",
      alignSelf: "stretch",
      flexDirection: "row",
      gap: AppLayout.compactGap,
      justifyContent: "flex-end",
    },
    activeFilterContent: {
      gap: AppLayout.compactGap,
      paddingRight: AppLayout.screenPadding,
    },
    filterChipTarget: {
      minHeight: AppLayout.minimumTouchSize,
      minWidth: AppLayout.minimumTouchSize,
      justifyContent: "center",
    },
    activeFilterChip: {
      alignItems: "center",
      backgroundColor: getAppColors().surfaceStrong,
      borderColor: getAppColors().primary,
      borderRadius: AllEntriesFilterUi.categoryChipRadius,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: AppLayout.compactGap,
      minHeight: AllEntriesFilterUi.activeFilterChipHeight,
      paddingHorizontal: AllEntriesFilterUi.activeFilterChipHorizontalPadding,
    },
    activeFilterChipLabel: {
      color: getAppColors().primary,
      fontSize: AllEntriesFilterUi.activeFilterChipLabelFontSize,
      fontWeight: "700",
      maxWidth: "100%",
    },
    pressed: {
      opacity: 0.7,
    },
  }),
);
