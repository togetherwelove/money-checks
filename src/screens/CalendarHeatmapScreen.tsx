import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useLayoutEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { sheetConfirmOptions } from "../app/sheetHeaderActions";
import type { SignedInStackParamList } from "../app/signedInNavigation";
import { Feather } from "../components/AppIcons";
import { CalendarHeatmapPreview } from "../components/appSettings/CalendarHeatmapPreview";
import { HeatmapPreviewHeader } from "../components/appSettings/HeatmapPreviewHeader";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsRow } from "../components/appSettings/SettingsRow";
import { AppSettingsCopy } from "../constants/appSettings";
import {
  CalendarHeatmapCopy,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  CalendarHeatmapOptions,
  CalendarHeatmapPreviewOnly,
  canApplyCalendarHeatmap,
} from "../constants/calendarHeatmap";
import { getAppColors } from "../constants/colors";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { SubscriptionMessages } from "../constants/subscription";
import { AppTextBreakProps, CompactTextProps } from "../constants/textLayout";
import type { AppColorScheme } from "../constants/theme";
import { getBrandPlusTextStyle } from "../constants/uiStyles";
import {
  getSettingsGroupStyles,
  SettingsGroupDesign as Design,
} from "../constants/settingsGroupStyles";
import { useAppTheme } from "../hooks/useAppTheme";

// Pin only the week, leaving the heading and caption free to scroll on short screens.
const previewHeaderIndices = [1];

type Props = {
  navigation: NativeStackNavigationProp<SignedInStackParamList, "calendar-heatmap">;
  isPlusActive: boolean;
  mode: CalendarHeatmapMode;
  onChange: (mode: CalendarHeatmapMode) => void;
};

export function CalendarHeatmapScreen({ navigation, isPlusActive, mode, onChange }: Props) {
  const scheme = useAppTheme();
  const [selection, setSelection] = useState<CalendarHeatmapMode>();
  const draft = selection ?? mode;
  const previewOnly = !canApplyCalendarHeatmap(draft, isPlusActive);
  const [previewOverride, setPreviewOverride] = useState<AppColorScheme>();
  const previewScheme = previewOverride ?? scheme;
  const group = getSettingsGroupStyles();

  useLayoutEffect(() => {
    let canApply = !previewOnly && draft !== mode;
    const confirm = () => {
      if (!canApply || !navigation.isFocused()) return;
      canApply = false;
      onChange(draft);
      navigation.goBack();
    };
    navigation.setOptions(sheetConfirmOptions(AppSettingsCopy.heatmapApply, confirm, !canApply));
    return () => {
      canApply = false;
    };
  }, [draft, mode, navigation, onChange, previewOnly, scheme]);

  return (
    <ScrollView
      style={styles.scroll}
      nestedScrollEnabled
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[group.page, styles.page]}
      stickyHeaderIndices={previewHeaderIndices}
    >
      <HeatmapPreviewHeader scheme={previewScheme} onChange={setPreviewOverride} />
      <View style={[styles.preview, { backgroundColor: getAppColors().screenBackground }]}>
        <CalendarHeatmapPreview mode={draft} scheme={previewScheme} />
      </View>
      <Text {...AppTextBreakProps} style={[group.caption, styles.caption]}>
        {previewOnly ? CalendarHeatmapPreviewOnly : CalendarHeatmapCopy[draft].description}
      </Text>
      <SettingsGroup>
        {CalendarHeatmapOptions.map((option) => {
          const selected = option === draft;
          const { label } = CalendarHeatmapCopy[option];
          return (
            <SettingsRow
              key={option}
              label={label}
              labelAccessory={
                option === CalendarHeatmapModes.background ? (
                  <Text {...CompactTextProps} style={getBrandPlusTextStyle()}>
                    {SubscriptionMessages.heroBrandPlus}
                  </Text>
                ) : undefined
              }
              accessibilityLabel={label}
              accessibilityValue={
                canApplyCalendarHeatmap(option, isPlusActive)
                  ? undefined
                  : { text: CalendarHeatmapPreviewOnly }
              }
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, selected }}
              onPress={() => setSelection(option)}
              trailing={
                <View style={styles.check}>
                  {selected && (
                    <Feather name="check" size={Design.iconSize} color={getAppColors().primary} />
                  )}
                </View>
              }
            />
          );
        })}
      </SettingsGroup>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  page: { maxWidth: ResponsiveLayout.formMaxWidth, paddingTop: Design.textGap },
  preview: { paddingVertical: Design.titleGap },
  caption: { marginBottom: Design.verticalPadding },
  check: { width: Design.iconSize, height: Design.iconSize },
});
