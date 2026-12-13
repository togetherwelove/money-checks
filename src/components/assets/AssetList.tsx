import { useAppTheme } from "../../hooks/useAppTheme";
import { Pressable, Text, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "../AppIcons";
import { AssetConfig, AssetCopy as Copy, AssetKindIcons } from "../../constants/assets";
import { getAssetStyles } from "../../constants/assetStyles";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import type { AssetPortfolio, PersonalAsset } from "../../types/asset";
import { assetKind, assetBalance, formatAssetAmount } from "../../utils/assets";

export function AssetList({
  portfolio,
  onSelect,
}: {
  portfolio: AssetPortfolio;
  onSelect?: (asset: PersonalAsset) => void;
}) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  const assetStyles = getAssetStyles();
  const active = portfolio.assets
    .filter((asset) => !asset.deleted_on)
    .sort(
      (left, right) =>
        Number(right.is_shared) - Number(left.is_shared) ||
        left.name.localeCompare(right.name, AssetConfig.locale),
    );
  return (
    <View style={styles.card}>
      {active.map((asset, index) => {
        const balance = formatAssetAmount(assetBalance(portfolio, asset.id));
        const kind = assetKind(asset.kind);
        return (
          <View key={asset.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              accessibilityRole="button"
              disabled={!onSelect}
              accessibilityState={{ disabled: !onSelect }}
              accessibilityLabel={`${asset.name}${Copy.separator}${Copy.view}`}
              accessibilityValue={{ text: `${kind.label}${Copy.separator}${balance}` }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              onPress={() => onSelect?.(asset)}
            >
              <MaterialCommunityIcons
                accessible={false}
                name={AssetKindIcons[asset.kind]}
                size={SettingsGroupDesign.iconSize}
                color={getAppColors().mutedStrongText}
              />
              <View style={styles.content}>
                <Text
                  style={[assetStyles.listBalance, kind.group === "debt" && styles.destructive]}
                >
                  {balance}
                </Text>
                <Text style={styles.description}>{asset.name}</Text>
              </View>
              <Feather
                name="chevron-right"
                size={SettingsGroupDesign.iconSize}
                color={getAppColors().mutedStrongText}
              />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
