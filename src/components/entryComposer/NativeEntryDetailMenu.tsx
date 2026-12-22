import { useAppTheme } from "../../hooks/useAppTheme";
import { Host, HStack, Image, Menu, Text as NativeText } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  accessibilityValue,
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { type ReactNode, useMemo } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import {
  getEntryDetailLabelStyle,
  EntryDetailMenuStyle,
  EntryDetailRowStyle,
} from "../../constants/entryDetailStyles";
import { AppTextScale, CompactTextProps, resolveTextScale } from "../../constants/textLayout";
import { getAppColors } from "../../constants/colors";
import { AppSettingsUi } from "../../constants/appSettings";
import { EntryComposerUi } from "../../constants/entryComposer";
import { AppLayout } from "../../constants/layout";
import { MenuDesign } from "../../constants/menuDesign";
import { SystemIcons } from "../../constants/systemIcons";
import { createThemeValue } from "../../lib/appTheme";

const menuModifiers = [buttonStyle("plain")];
const getTriggerModifiers = createThemeValue(() => [
  frame({
    maxWidth: Infinity,
    minHeight: EntryComposerUi.fieldHeight,
    maxHeight: EntryComposerUi.fieldHeight,
    alignment: "trailing",
  }),
  contentShape(shapes.rectangle()),
  foregroundStyle(getAppColors().primary),
]);
const iconSize = AppSettingsUi.selectionChevronIconSize;
const iconModifiers = [frame({ width: iconSize, height: iconSize })];

export function NativeEntryDetailMenu({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  const colorScheme = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const size = MenuDesign.titleFontSize * resolveTextScale(fontScale, AppTextScale.compact);
  const valueModifiers = useMemo(() => [font({ size, weight: "semibold" }), lineLimit(1)], [size]);
  return (
    <View style={EntryDetailRowStyle}>
      <Text {...CompactTextProps} numberOfLines={1} style={getEntryDetailLabelStyle()}>
        {label}
      </Text>
      <Host
        colorScheme={colorScheme}
        style={EntryDetailMenuStyle}
        alignment="trailing"
        ignoreSafeArea="all"
      >
        <Menu
          testID={label}
          modifiers={[...menuModifiers, accessibilityLabel(label), accessibilityValue(value)]}
          label={
            <HStack
              alignment="center"
              spacing={AppLayout.compactGap}
              modifiers={getTriggerModifiers()}
            >
              <NativeText modifiers={valueModifiers}>{value}</NativeText>
              <Image
                systemName={SystemIcons["chevron-down"]}
                size={iconSize}
                modifiers={iconModifiers}
              />
            </HStack>
          }
        >
          {children}
        </Menu>
      </Host>
    </View>
  );
}
