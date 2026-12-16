import { Divider, Text, VStack } from "@expo/ui/swift-ui";
import type { ReactNode } from "react";
import { getNativeSettingsGroupStyles } from "../../constants/nativeSettingsGroupStyles.ios";
import { getNativeSettingsStyles } from "../../constants/nativeSettingsStyles";
import { SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { SeparatedRows } from "./SeparatedRows";

export function NativeSettingsGroup({
  children,
  description,
}: {
  children: ReactNode;
  description?: string;
}) {
  useAppTheme();
  const styles = getNativeSettingsGroupStyles();
  return (
    <VStack modifiers={getNativeSettingsStyles().menuGroup}>
      <VStack spacing={SettingsGroupDesign.titleGap} alignment="leading" modifiers={styles.section}>
        <VStack spacing={0} modifiers={styles.outer}>
          <VStack spacing={0} modifiers={styles.inner}>
            <SeparatedRows divider={<Divider modifiers={styles.divider} />}>
              {children}
            </SeparatedRows>
          </VStack>
        </VStack>
        {description ? <Text modifiers={styles.caption}>{description}</Text> : null}
      </VStack>
    </VStack>
  );
}
