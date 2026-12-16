import { useNavigation, usePreventRemove } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { type ReactNode, useCallback, useLayoutEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { sheetCloseOptions, sheetConfirmOptions } from "../../app/sheetHeaderActions";
import type { SignedInStackParamList } from "../../app/signedInNavigation";
import { getAppColors } from "../../constants/colors";
import { EntryComposerCopy } from "../../constants/entryComposer";
import { useAppTheme } from "../../hooks/useAppTheme";
import { AppNativeHeaderTitle } from "../AppNativeHeaderTitle";
import type { SheetHeaderAction } from "../NativeSelectionSheet";

type Props = {
  children: ReactNode;
  title: string;
  dismissible: boolean;
  requiresCloseConfirmation: boolean;
  onClose: () => void;
  action?: SheetHeaderAction;
};

export function AssetEditorFrame({
  children,
  title,
  dismissible,
  requiresCloseConfirmation,
  onClose,
  action,
}: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList, "assets">>();
  const scheme = useAppTheme();
  const saving = !dismissible || Boolean(action?.loading);
  const disabled = Boolean(action?.disabled);
  const label = action?.label;

  // Keep the native buttons connected to the latest draft without reinstalling them on each edit.
  const closeRef = useRef<(() => void) | undefined>(undefined);
  const saveRef = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    closeRef.current = saving ? undefined : onClose;
    saveRef.current = saving || disabled ? undefined : action?.onPress;
    return () => {
      closeRef.current = undefined;
      saveRef.current = undefined;
    };
  }, [onClose, action, saving, disabled]);
  const close = useCallback(() => closeRef.current?.(), []);
  usePreventRemove(saving || requiresCloseConfirmation, close);

  useLayoutEffect(() => {
    const confirm =
      label && !saving
        ? sheetConfirmOptions(label, () => saveRef.current?.(), disabled)
        : {
            unstable_headerRightItems: undefined,
            headerRight: saving
              ? () => (
                  <ActivityIndicator
                    accessibilityLabel={EntryComposerCopy.saving}
                    color={getAppColors().primary}
                  />
                )
              : undefined,
          };
    navigation.setOptions({
      gestureEnabled: false,
      headerTitle: () => <AppNativeHeaderTitle title={title} />,
      ...sheetCloseOptions(EntryComposerCopy.closeSheet, close, saving),
      ...confirm,
    });
  }, [navigation, scheme, title, close, label, saving, disabled]);

  return (
    <SafeAreaView edges={["bottom"]} style={styles.editor}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  editor: { flex: 1 },
});
