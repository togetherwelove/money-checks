import { StyleSheet, Text, TextInput, View } from "react-native";
import { AssetLinkCopy as Copy } from "../../constants/assetLink";
import { AssetConfig } from "../../constants/assets";
import { getAppColors } from "../../constants/colors";
import { EntryComposerCopy } from "../../constants/entryComposer";
import {
  EntryDetailRowStyle,
  getEntryDetailContainerStyle,
  getEntryDetailHintStyle,
  getEntryDetailInputStyle,
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
} from "../../constants/entryDetailStyles";
import { CompactTextProps, OneLineTextFitProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type { EntryAssetLink } from "../../types/assetLink";
import { formatDecimalAmountInput } from "../../utils/amount";
import { formatAssetAmount } from "../../utils/assets";

const amountFields = ["principal", "fee"] as const;

type Props = {
  link: EntryAssetLink;
  balance: number;
  interest: string;
  disabled: boolean;
  onChange: (values: Partial<EntryAssetLink>) => void;
};

export function EntryRepaymentFields({ link, balance, interest, disabled, onChange }: Props) {
  const colorScheme = useAppTheme();
  const styles = getStyles();
  return (
    <>
      {amountFields.map((field) => (
        <View style={styles.container} key={field}>
          <View style={EntryDetailRowStyle}>
            <Text {...CompactTextProps} style={styles.label}>
              {Copy[field]}
            </Text>
            <TextInput
              {...CompactTextProps}
              accessibilityLabel={Copy[field]}
              keyboardAppearance={colorScheme}
              keyboardType="decimal-pad"
              clearButtonMode="while-editing"
              editable={!disabled}
              placeholder={EntryComposerCopy.detailInputPlaceholder}
              placeholderTextColor={getAppColors().mutedText}
              value={formatDecimalAmountInput(link[field], AssetConfig.currency)}
              style={styles.input}
              onChangeText={(value) => onChange({ [field]: value.replaceAll(",", "") })}
            />
          </View>
        </View>
      ))}
      <View style={styles.container}>
        <View style={styles.result}>
          <Text {...CompactTextProps} style={styles.label}>
            {Copy.interest}
          </Text>
          <Text {...OneLineTextFitProps} style={styles.value}>
            {formatDecimalAmountInput(interest, AssetConfig.currency)}
          </Text>
        </View>
      </View>
      <View style={styles.container}>
        <View style={styles.result}>
          <Text {...CompactTextProps} style={styles.label}>
            {Copy.after}
          </Text>
          <Text {...OneLineTextFitProps} style={styles.value}>
            {formatAssetAmount(balance - Number(link.principal || 0))}
          </Text>
        </View>
        <Text style={styles.hint}>{Copy.estimate}</Text>
        {!link.cashAssetId ? <Text style={styles.hint}>{Copy.noCash}</Text> : null}
      </View>
    </>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    container: getEntryDetailContainerStyle(),
    label: getEntryDetailLabelStyle(),
    hint: getEntryDetailHintStyle(),
    input: getEntryDetailInputStyle(),
    result: { ...EntryDetailRowStyle, flexWrap: "wrap", alignContent: "center" },
    value: {
      ...getEntryDetailValueStyle(),
      color: getAppColors().text,
      marginLeft: "auto",
      textAlign: "right",
    },
  }),
);
