import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AssetConfig, AssetCopy as Copy } from "../../constants/assets";
import { getAssetStyles } from "../../constants/assetStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { adjustAssetAmount } from "../../utils/assets";
import { AssetTextInput } from "./AssetTextInput";

export function AssetAmountAdjustment({
  amount,
  disabled,
  onApply,
}: {
  amount: string;
  disabled: boolean;
  onApply: (amount: string) => void;
}) {
  const colorScheme = useAppTheme();
  const styles = getAssetStyles();
  const [difference, setDifference] = useState("");
  const [invalid, setInvalid] = useState(false);
  const canApply = !disabled && Number(difference) > 0;

  function apply(subtract: boolean) {
    const adjusted = adjustAssetAmount(amount, difference.replace(/\.$/, ""), subtract);
    setInvalid(adjusted === null);
    if (adjusted === null) return;
    onApply(adjusted);
    setDifference("");
  }

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AssetTextInput
          label={Copy.amountDifference}
          placeholder={Copy.amountDifference}
          style={styles.grow}
          value={difference}
          disabled={disabled}
          keyboardAppearance={colorScheme}
          numeric
          maxLength={AssetConfig.detailMaxLength}
          onChangeText={(raw) => {
            if (!/^\d*(\.\d*)?$/.test(raw)) return;
            setDifference(raw.startsWith(".") ? `0${raw}` : raw);
            setInvalid(false);
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canApply }}
          disabled={!canApply}
          onPress={() => apply(false)}
          style={[styles.chip, !canApply && styles.disabled]}
        >
          <Text style={styles.action}>{Copy.addDifference}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canApply }}
          disabled={!canApply}
          onPress={() => apply(true)}
          style={[styles.chip, !canApply && styles.disabled]}
        >
          <Text style={styles.action}>{Copy.subtractDifference}</Text>
        </Pressable>
      </View>
      {invalid ? <Text style={styles.error}>{Copy.invalidAdjustment}</Text> : null}
    </View>
  );
}
