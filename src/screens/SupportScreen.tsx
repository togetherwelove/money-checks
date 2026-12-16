import { SettingsPage } from "../components/appSettings/SettingsPage";
import { SettingsRow } from "../components/appSettings/SettingsRow";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";

import { SupportPackageIcon } from "../components/SupportPackageIcon";
import { getAppColors } from "../constants/colors";
import {
  SupportMessages,
  getSupportPackageCatalog,
  type SupportPackageIdentifier,
  SupportUi,
} from "../constants/support";
import { OneLineTextFitProps } from "../constants/textLayout";
import { getSupportingTextStyle } from "../constants/uiStyles";
import type { SupportPackageSnapshot } from "../lib/subscription/supportClient";

type SupportScreenProps = {
  isLoading: boolean;
  onPurchasePackage: (identifier: SupportPackageIdentifier) => Promise<void>;
  packages: SupportPackageSnapshot[];
  screenTitle: ReactNode;
};

export function SupportScreen({
  isLoading,
  onPurchasePackage,
  packages,
  screenTitle,
}: SupportScreenProps) {
  const styles = getStyles();
  useAppTheme();
  return (
    <SettingsPage screenTitle={screenTitle}>
      {getSupportPackageCatalog().map((item) => {
        const matchingPackage = packages.find(
          (currentPackage) => currentPackage.identifier === item.identifier,
        );
        const priceLabel = matchingPackage?.priceLabel ?? SupportMessages.pricePendingLabel;
        const isDisabled = isLoading || !matchingPackage;

        return (
          <SettingsGroup key={item.identifier} description={item.description}>
            <SettingsRow
              disabled={isDisabled}
              label={item.title}
              labelProps={OneLineTextFitProps}
              leading={<SupportPackageIcon item={item} />}
              trailing={
                <Text {...OneLineTextFitProps} style={styles.priceLabel}>
                  {priceLabel}
                </Text>
              }
              accessibilityLabel={item.title}
              accessibilityValue={{ text: priceLabel }}
              onPress={() => onPurchasePackage(item.identifier)}
              rowStyle={styles.packageCard}
            />
          </SettingsGroup>
        );
      })}
      {packages.length === 0 && !isLoading ? (
        <Text style={styles.unavailableDescription}>{SupportMessages.unavailableDescription}</Text>
      ) : null}
    </SettingsPage>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    packageCard: {
      paddingVertical: (SettingsGroupDesign.rowMinHeight - SupportUi.iconContainerSize) / 2,
    },
    priceLabel: getSettingsGroupStyles().value,
    unavailableDescription: {
      ...getSupportingTextStyle(),
      color: getAppColors().mutedStrongText,
      textAlign: "center",
    },
  }),
);
