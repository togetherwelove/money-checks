import { useEffect, useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { AppMessages } from "../../constants/messages";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useSheetTransition } from "../../hooks/useSheetTransition";
import { normalizeLedgerShareCode } from "../../lib/ledgerShareCode";
import { NativeSelectionSheet } from "../NativeSelectionSheet";
import { SettingsInput } from "../appSettings/SettingsInput";

export function useShareCodePrompt() {
  useAppTheme();
  const sheet = useSheetTransition();
  const [draft, setDraft] = useState("");
  const pending = useRef<((code: string | null) => void) | null>(null);
  const styles = getSettingsGroupStyles();

  useEffect(
    () => () => {
      pending.current?.(null);
      pending.current = null;
    },
    [],
  );

  function open(initialValue: string) {
    return new Promise<string | null>((resolve) => {
      if (pending.current) return resolve(null);
      pending.current = resolve;
      setDraft(initialValue);
      sheet.setOpen(true);
    });
  }

  function finish(code: string | null) {
    if (!sheet.isOpen) return;
    Keyboard.dismiss();
    sheet.closeAfterDismiss(() => {
      pending.current?.(code);
      pending.current = null;
    });
  }

  const confirm = () => {
    if (draft) finish(draft);
  };
  const dialog = sheet.isPresented ? (
    <NativeSelectionSheet
      isOpen={sheet.isOpen}
      title={AppMessages.accountJoinPlaceholder}
      action={{ label: AppMessages.accountJoinAction, onPress: confirm, disabled: !draft }}
      onClose={() => finish(null)}
      onDismiss={sheet.onDismiss}
    >
      <View style={styles.page}>
        <SettingsInput
          placeholder={AppMessages.accountJoinPlaceholder}
          autoCapitalize="characters"
          autoFocus
          onChangeText={(text) => setDraft(normalizeLedgerShareCode(text))}
          onSubmitEditing={confirm}
          value={draft}
        />
      </View>
    </NativeSelectionSheet>
  ) : null;
  return { open, dialog };
}
