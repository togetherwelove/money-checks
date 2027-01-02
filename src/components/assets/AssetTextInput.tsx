import { useRef } from "react";
import {
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { AssetConfig, AssetCopy } from "../../constants/assets";
import { getAssetStyles } from "../../constants/assetStyles";
import { getAppColors } from "../../constants/colors";
import { EntryComposerUi } from "../../constants/entryComposer";
import { formatDecimalAmountInput } from "../../utils/amount";
import { Feather } from "../AppIcons";

type Props = Pick<
  TextInputProps,
  "keyboardAppearance" | "maxLength" | "multiline" | "placeholder" | "value"
> & {
  label: string;
  disabled: boolean;
  numeric?: boolean;
  style?: ViewStyle;
  onChangeText: (value: string) => void;
};

export function AssetTextInput({
  label,
  value = "",
  disabled,
  numeric,
  style,
  onChangeText,
  ...input
}: Props) {
  const ref = useRef<TextInputInstance>(null);
  const styles = getAssetStyles();
  const canClear = !disabled && Boolean(value);
  return (
    <View style={[styles.inputFrame, style]}>
      <TextInput
        {...input}
        ref={ref}
        accessibilityLabel={label}
        editable={!disabled}
        keyboardType={numeric ? "decimal-pad" : "default"}
        style={[styles.input, canClear && styles.inputWithClear]}
        value={numeric ? formatDecimalAmountInput(value, AssetConfig.currency) : value}
        onChangeText={numeric ? (text) => onChangeText(text.replaceAll(",", "")) : onChangeText}
      />
      {canClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={AssetCopy.clearInput(label)}
          style={styles.clearButton}
          onPress={() => {
            onChangeText("");
            ref.current?.focus();
          }}
        >
          <Feather
            name="x-circle"
            size={EntryComposerUi.cancelIconSize}
            color={getAppColors().mutedText}
          />
        </Pressable>
      ) : null}
    </View>
  );
}
