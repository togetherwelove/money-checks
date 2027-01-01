import type { ComponentProps } from "react";
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { RootSiblingParent } from "react-native-root-siblings";
import { SafeAreaView } from "react-native-safe-area-context";
import { getAppColors } from "../../constants/colors";
import { EntryComposerUi as Ui } from "../../constants/entryComposer";
import { ResponsiveLayout } from "../../constants/responsiveLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { ComposerBlockingModal } from "../ComposerBlockingModal";
import type { NativeSelectionSheet } from "../NativeSelectionSheet";
import { useEntryHeaderSwipe } from "./useEntryHeaderSwipe";

// A UIKit formSheet can still follow a vertical pan when dismissal is disabled.
// Keep the modal mounted and give only the header a recognizer, never the grid.
export function EntrySheetFrame({
  children,
  header,
  isOpen,
  dismissible = true,
  onClose,
  onShow,
  onDismiss,
}: ComponentProps<typeof NativeSelectionSheet>) {
  useAppTheme();
  const styles = getStyles();
  const { width, height } = useWindowDimensions();
  const floating =
    width >= ResponsiveLayout.splitViewMinWidth && height >= ResponsiveLayout.compactHeight;
  const canClose = isOpen && dismissible;
  const requestClose = canClose ? onClose : undefined;
  const { handlers, translateY } = useEntryHeaderSwipe(requestClose);

  return (
    <ComposerBlockingModal
      transparent
      presentationStyle="overFullScreen"
      overlayEdges={["top"]}
      animationType="slide"
      visible={isOpen}
      onShow={onShow}
      onDismiss={onDismiss}
      onRequestClose={requestClose}
    >
      <RootSiblingParent inactive={!isOpen}>
        <View style={styles.stage} onAccessibilityEscape={requestClose}>
          {floating && (
            <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={requestClose} />
          )}
          <Animated.View
            style={[styles.sheet, floating && styles.floating, { transform: [{ translateY }] }]}
          >
            <SafeAreaView edges={["bottom", "left", "right"]} style={styles.content}>
              <View {...handlers} pointerEvents={canClose ? "auto" : "none"}>
                {header}
              </View>
              {children}
            </SafeAreaView>
          </Animated.View>
        </View>
      </RootSiblingParent>
    </ComposerBlockingModal>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    stage: { flex: 1, justifyContent: "center" },
    sheet: {
      flex: 1,
      backgroundColor: getAppColors().surface,
      borderTopLeftRadius: Ui.sheetCardRadius,
      borderTopRightRadius: Ui.sheetCardRadius,
      borderCurve: "continuous",
      overflow: "hidden",
    },
    floating: {
      alignSelf: "center",
      width: ResponsiveLayout.formMaxWidth,
      maxHeight: Ui.floatingSheetMaxHeight,
      borderRadius: Ui.sheetCardRadius,
      marginVertical: Ui.sheetPadding,
    },
    content: { flex: 1 },
  }),
);
