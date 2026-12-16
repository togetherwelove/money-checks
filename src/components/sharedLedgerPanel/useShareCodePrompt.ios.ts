import { Alert } from "react-native";
import { LedgerBookManagementCopy } from "../../constants/ledgerBookManagement";
import { AppMessages } from "../../constants/messages";

function open(initialValue: string) {
  return new Promise<string | null>((resolve) => {
    Alert.prompt(
      AppMessages.accountJoinPlaceholder,
      undefined,
      [
        {
          text: LedgerBookManagementCopy.cancelAction,
          style: "cancel",
          onPress: () => resolve(null),
        },
        { text: AppMessages.accountJoinAction, onPress: (code?: string) => resolve(code ?? "") },
      ],
      "plain-text",
      initialValue,
      "ascii-capable",
    );
  });
}

export function useShareCodePrompt() {
  return { open, dialog: null };
}
