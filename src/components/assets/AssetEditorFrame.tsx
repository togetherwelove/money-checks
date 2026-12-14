import { usePreventRemove } from "@react-navigation/native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppLayout } from "../../constants/layout";
import type { SheetHeaderAction } from "../NativeSelectionSheet";
import { EntryComposerHeader } from "../entryComposer/EntryComposerHeader";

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
  const saving = !dismissible || Boolean(action?.loading);
  const close = () => {
    if (!saving) onClose();
  };
  usePreventRemove(saving || requiresCloseConfirmation, close);
  return (
    <SafeAreaView edges={["bottom"]} style={styles.editor}>
      <EntryComposerHeader
        title={title}
        saving={saving}
        onClose={close}
        actionLabel={action?.label}
        actionDisabled={action?.disabled}
        onAction={action?.onPress}
      />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  editor: { flex: 1, paddingTop: AppLayout.cardContentPadding },
});
