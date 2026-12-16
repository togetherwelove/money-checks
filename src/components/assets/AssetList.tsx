import { useAppTheme } from "../../hooks/useAppTheme";
import { View } from "react-native";
import { SettingsGroup } from "../appSettings/SettingsGroup";
import { SettingsRow } from "../appSettings/SettingsRow";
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
    <SettingsGroup>
      {active.map((asset) => {
        const balance = formatAssetAmount(assetBalance(portfolio, asset.id));
        const kind = assetKind(asset.kind);
        return (
          <SettingsRow
            key={asset.id}
            label={balance}
            labelProps={{ style: assetStyles.listBalance }}
            description={asset.name}
            destructive={kind.group === "debt"}
            disabled={!onSelect}
            accessibilityLabel={`${asset.name}${Copy.separator}${Copy.view}`}
            accessibilityValue={{ text: `${kind.label}${Copy.separator}${balance}` }}
            onPress={() => onSelect?.(asset)}
            leading={
              <View style={styles.iconSlot}>
                <MaterialCommunityIcons
                  accessible={false}
                  name={AssetKindIcons[asset.kind]}
                  size={SettingsGroupDesign.iconSize}
                  color={getAppColors().mutedStrongText}
                />
              </View>
            }
            trailing={
              <Feather
                name="chevron-right"
                size={SettingsGroupDesign.iconSize}
                color={getAppColors().mutedStrongText}
              />
            }
          />
        );
      })}
    </SettingsGroup>
  );
}
