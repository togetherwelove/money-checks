import {
  LedgerBookManagementHeaderContext,
  useLedgerBookManagementHeader,
} from "./ledgerBookManagementHeader";
import type { ReactNode } from "react";
import { LedgerBookManagementCopy } from "../../constants/ledgerBookManagement";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useSheetTransition } from "../../hooks/useSheetTransition";
import { SettingsIconButton } from "../appSettings/SettingsIconButton";
import { BlockingOverlay } from "../BlockingOverlay";
import { KeyboardAwareScrollView } from "../KeyboardAwareScrollView";
import { NativeSelectionSheet } from "../NativeSelectionSheet";

type Props = {
  inline?: boolean;
  isBusy?: boolean;
  onOpenSubscription: () => void;
  children: (onOpenSubscription: () => void) => ReactNode;
};

export function LedgerBookManagementAccess({
  inline = false,
  isBusy = false,
  onOpenSubscription,
  children,
}: Props) {
  useAppTheme();
  const sheet = useSheetTransition();
  const header = useLedgerBookManagementHeader();
  if (inline) return children(onOpenSubscription);
  return (
    <>
      <SettingsIconButton
        icon="users"
        label={LedgerBookManagementCopy.manageMembersAction}
        disabled={isBusy || sheet.isPresented}
        onPress={() => sheet.setOpen(true)}
      />
      {sheet.isPresented ? (
        <NativeSelectionSheet
          isOpen={sheet.isOpen}
          title={LedgerBookManagementCopy.manageMembersAction}
          action={header.action}
          dismissible={!isBusy}
          onClose={() => {
            if (!isBusy) sheet.setOpen(false);
          }}
          onDismiss={sheet.onDismiss}
        >
          <LedgerBookManagementHeaderContext.Provider value={header.setAction}>
            <KeyboardAwareScrollView contentContainerStyle={getSettingsGroupStyles().page}>
              {children(() => sheet.closeAfterDismiss(onOpenSubscription))}
            </KeyboardAwareScrollView>
          </LedgerBookManagementHeaderContext.Provider>
          {isBusy ? <BlockingOverlay /> : null}
        </NativeSelectionSheet>
      ) : null}
    </>
  );
}
