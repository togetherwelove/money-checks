import type { AllEntriesDateRange, ReportMember } from "../../constants/allEntries";
import { createThemeValue } from "../../lib/appTheme";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { useAppTheme } from "../../hooks/useAppTheme";
import { AppScrollBehavior } from "../../constants/scroll";
import { Feather } from "../AppIcons";
import type { ReactNode } from "react";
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

type AllEntriesFilterBarProps = {
  filterCount: number;
  searchQuery: string;
  onChangeSearchQuery: (searchQuery: string) => void;
  onCloseSearch?: () => void;
  onOpenFilter: () => void;
  children?: ReactNode;
};

export function AllEntriesFilterBar({
  filterCount,
  searchQuery,
  onChangeSearchQuery,
  onCloseSearch,
  onOpenFilter,
  children,
}: AllEntriesFilterBarProps) {
  const styles = getStyles();
  useAppTheme();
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
    <View pointerEvents="box-none" style={styles.container}>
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

      {children}
    </View>
  );
}

type ActiveFiltersProps = {
  dateRange: AllEntriesDateRange | null;
  onRemoveDateRange: () => void;
  categoryLabelById: ReadonlyMap<string, string>;
  selectedCategoryIds: readonly string[];
  onRemoveCategory: (categoryId: string) => void;
  members?: readonly ReportMember[];
  quickMembers?: readonly ReportMember[];
  onSelectMember?: (key: string | null) => void;
  memberKeys: readonly string[];
  onRemoveMember: (key: string) => void;
  entryTypeFilter: AllEntriesEntryTypeFilter;
  onRemoveEntryType: () => void;
};

export function AllEntriesActiveFilters({
  dateRange,
  onRemoveDateRange,
  categoryLabelById,
  selectedCategoryIds,
  onRemoveCategory,
  members,
  quickMembers,
  onSelectMember,
  memberKeys,
  onRemoveMember,
  entryTypeFilter,
  onRemoveEntryType,
}: ActiveFiltersProps) {
  const styles = getStyles();
  useAppTheme();
  return (
    <View style={[styles.activeFilterRow, quickMembers && styles.quickFilterRow]}>
      <ScrollView
        {...AppScrollBehavior}
        contentContainerStyle={styles.activeFilterContent}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.activeFilterList}
      >
        {quickMembers && onSelectMember ? (
          <>
            <FilterChip
              label={AllEntriesFilterCopy.allMembers}
              selected={!memberKeys.length}
              onPress={() => onSelectMember(null)}
            />
            {quickMembers.map(({ key, label }) => (
              <FilterChip
                key={key}
                label={label}
                selected={memberKeys.includes(key)}
                onPress={() => onSelectMember(memberKeys.includes(key) ? null : key)}
              />
            ))}
          </>
        ) : (
          members?.map(({ key, label }) =>
            memberKeys.includes(key) ? (
              <FilterChip
                key={key}
                label={`${AllEntriesFilterCopy.memberLabel} · ${label}`}
                onPress={() => onRemoveMember(key)}
              />
            ) : null,
          )
        )}
        {dateRange ? (
          <FilterChip
            label={`${dateRange.startDate} ~ ${dateRange.endDate}`}
            onPress={onRemoveDateRange}
          />
        ) : null}
        {entryTypeFilter !== AllEntriesEntryTypeFilters.all ? (
          <FilterChip
            label={formatAllEntriesEntryTypeFilterLabel(entryTypeFilter)}
            onPress={onRemoveEntryType}
          />
        ) : null}
        {selectedCategoryIds.map((categoryId) => {
          const categoryLabel = categoryLabelById.get(categoryId);
          return categoryLabel ? (
            <FilterChip
              key={categoryId}
              label={categoryLabel}
              onPress={() => onRemoveCategory(categoryId)}
            />
          ) : null;
        })}
      </ScrollView>
    </View>
  );
}

function FilterChip({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
}) {
  const removable = selected === undefined;
  const styles = getStyles();
  useAppTheme();
  return (
    <Pressable
      accessibilityLabel={
        removable
          ? `${label} ${AllEntriesFilterCopy.removeFilterAccessibilitySuffix}`
          : `${AllEntriesFilterCopy.memberTarget}, ${label}`
      }
      accessibilityState={removable ? undefined : { selected }}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.filterChipTarget, pressed && styles.pressed]}
    >
      <View style={[styles.activeFilterChip, selected === false && styles.unselectedChip]}>
        <Text
          numberOfLines={1}
          style={[styles.activeFilterChipLabel, selected === false && styles.unselectedLabel]}
        >
          {label}
        </Text>
        {removable ? (
          <Feather
            color={getAppColors().primary}
            name="x"
            size={AllEntriesFilterUi.activeFilterChipIconSize}
          />
        ) : null}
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
    quickFilterRow: { justifyContent: "flex-start" },
    unselectedChip: {
      backgroundColor: getAppColors().surface,
      borderColor: getAppColors().border,
    },
    unselectedLabel: { color: getAppColors().mutedText, fontWeight: "500" },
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
