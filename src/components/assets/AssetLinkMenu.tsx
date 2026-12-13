import { useAppTheme } from "../../hooks/useAppTheme";
import { MenuView } from "../AppMenu";
import { Keyboard, Pressable, Text, View } from "react-native";
import { getAssetStyles } from "../../constants/assetStyles";
import { AssetLinkCopy as Copy } from "../../constants/assetLink";
import { AppSettingsUi } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import {
  EntryDetailRowStyle,
  getEntryDetailContainerStyle,
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
} from "../../constants/entryDetailStyles";
import { SettingValueActionStyle } from "../../constants/uiStyles";
import { Feather } from "../AppIcons";

const entryMenuRow = { ...EntryDetailRowStyle, ...SettingValueActionStyle, flexShrink: 1 };
const shrink = { flexShrink: 1 };

export function AssetLinkMenu({
  label,
  value,
  options,
  onChange,
  disabled = false,
  inline = false,
}: {
  label: string;
  value?: string | null;
  options: { id: string; name: string }[];
  onChange: (id: string | null) => void;
  disabled?: boolean;
  inline?: boolean;
}) {
  useAppTheme();
  const selected = options.find((option) => option.id === value);
  const displayValue = selected?.name ?? (value ? Copy.unavailable : Copy.none);
  return (
    <View
      style={
        inline ? [getEntryDetailContainerStyle(), EntryDetailRowStyle] : getAssetStyles().section
      }
    >
      <Text style={inline ? getEntryDetailLabelStyle() : getAssetStyles().label}>{label}</Text>
      <MenuView
        style={inline ? shrink : undefined}
        actions={[
          { id: "none", title: Copy.none, state: !value ? "on" : "off" },
          ...options.map((option) => ({
            id: option.id,
            title: option.name,
            state: (value === option.id ? "on" : "off") as "on" | "off",
          })),
        ]}
        onOpenMenu={() => Keyboard.dismiss()}
        onPressAction={({ nativeEvent }) => {
          if (!disabled) onChange(nativeEvent.event === "none" ? null : nativeEvent.event);
        }}
      >
        <Pressable
          disabled={disabled}
          pointerEvents={disabled ? "none" : "auto"}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: displayValue }}
          style={inline ? entryMenuRow : getAssetStyles().row}
        >
          <Text
            style={
              inline
                ? [getEntryDetailValueStyle(), shrink]
                : [getAssetStyles().text, getAssetStyles().grow]
            }
            numberOfLines={inline ? 1 : undefined}
          >
            {displayValue}
          </Text>
          <Feather
            name="chevron-down"
            size={AppSettingsUi.selectionChevronIconSize}
            color={getAppColors().primary}
          />
        </Pressable>
      </MenuView>
    </View>
  );
}
