import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import type { PropsWithChildren, ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { ResponsivePageContentStyle } from "../constants/uiStyles";
import { useResponsiveFrame } from "../hooks/useResponsiveFrame";
import { singlePanePadding } from "../utils/windowDivision";

export function AdaptivePage({
  children,
  size = "page",
}: PropsWithChildren<{ size?: "form" | "page" | "viewport" }>) {
  const { ref, onLayout, division, fold } = useResponsiveFrame();
  return (
    <View
      ref={ref}
      onLayout={fold ? onLayout : undefined}
      style={[styles.viewport, singlePanePadding(division)]}
    >
      <View style={styles[size]}>{children}</View>
    </View>
  );
}

export function layoutAppScreen({
  children,
  options,
  route,
}: {
  children: ReactElement;
  options: NativeStackNavigationOptions;
  route: { name: string };
}) {
  if (route.name === "calendar") return children;
  // System sheets already avoid the fold and can have different insets from the window.
  if (options.presentation === "formSheet") {
    // Native sizing needs the scroll view itself, without the full-height page wrappers.
    if (options.sheetAllowedDetents === "fitToContents") return children;
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={["left", "right"]} style={styles.viewport}>
          <View style={styles.page}>{children}</View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }
  return <AdaptivePage>{children}</AdaptivePage>;
}

const styles = StyleSheet.create({
  viewport: { flex: 1, minHeight: 0 },
  page: { ...ResponsivePageContentStyle, flex: 1 },
  form: { ...ResponsivePageContentStyle, maxWidth: ResponsiveLayout.formMaxWidth, flex: 1 },
});
