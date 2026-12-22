import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { useEffect, useRef, type ReactNode } from "react";
import { Platform, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { RootSiblingParent } from "react-native-root-siblings";
import { getAppColors } from "../constants/colors";
import { ResponsivePageContentStyle } from "../constants/uiStyles";
import { ComposerBlockingModal } from "./ComposerBlockingModal";
import { EntryComposerHeader } from "./entryComposer/EntryComposerHeader";

export type SheetHeaderAction = {
  label: string;
  icon?: "check" | "plus";
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export function NativeSelectionSheet({
  children,
  isOpen,
  onClose,
  onShow,
  onDismiss,
  title,
  dismissible = true,
  requiresCloseConfirmation = false,
  header,
  centerContent,
  action,
}: {
  children: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  onShow?: () => void;
  onDismiss?: () => void;
  title: string;
  dismissible?: boolean;
  requiresCloseConfirmation?: boolean;
  header?: ReactNode;
  centerContent?: ReactNode;
  action?: SheetHeaderAction;
}) {
  const styles = getStyles();
  useAppTheme();
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    const closed = wasOpen.current && !isOpen;
    wasOpen.current = isOpen;
    // RN only exposes the native dismissal completion on iOS.
    if (Platform.OS !== "ios" && closed) onDismiss?.();
  }, [isOpen, onDismiss]);
  const canDismiss = isOpen && dismissible && !action?.loading;
  return (
    <ComposerBlockingModal
      visible={isOpen}
      onShow={onShow}
      onDismiss={onDismiss}
      animationType="slide"
      presentationStyle="formSheet"
      // Confirm pending input before dismissal; ordinary sheets follow the native gesture.
      allowSwipeDismissal={canDismiss && !requiresCloseConfirmation}
      onRequestClose={() => {
        if (canDismiss) onClose();
      }}
    >
      <RootSiblingParent inactive={!isOpen}>
        <SafeAreaProvider style={styles.background}>
          <SafeAreaView edges={["top", "bottom", "left", "right"]} style={styles.sheet}>
            {header ?? (
              <EntryComposerHeader
                title={title}
                centerContent={centerContent}
                saving={!canDismiss}
                onClose={() => {
                  if (canDismiss) onClose();
                }}
                actionLabel={action?.label}
                actionIcon={action?.icon}
                actionDisabled={action?.disabled}
                onAction={
                  action
                    ? () => {
                        if (canDismiss && !action.disabled) action.onPress();
                      }
                    : undefined
                }
              />
            )}
            {children}
          </SafeAreaView>
        </SafeAreaProvider>
      </RootSiblingParent>
    </ComposerBlockingModal>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    background: { backgroundColor: getAppColors().surface },
    sheet: { ...ResponsivePageContentStyle, flex: 1 },
  }),
);
