import type { ReactNode, Ref } from "react";
import type { ScrollViewInstance } from "react-native";
import { EntryComposerCopy } from "../../constants/entryComposer";
import { KeyboardAwareScrollView } from "../KeyboardAwareScrollView";
import { NativeSelectionSheet } from "../NativeSelectionSheet";

type Props = {
  children: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  visible: boolean;
  saving: boolean;
  requiresCloseConfirmation?: boolean;
  onClose: () => void;
  onShow?: () => void;
  onDismiss?: () => void;
  header?: ReactNode;
};

// EntryComposer owns the draft outside the modal's mount/unmount lifecycle.
export function EntryComposerSheet({
  children,
  scrollRef,
  visible,
  saving,
  requiresCloseConfirmation = false,
  onClose,
  onShow,
  onDismiss,
  header,
}: Props) {
  return (
    <NativeSelectionSheet
      isOpen={visible}
      dismissible={!saving}
      requiresCloseConfirmation={requiresCloseConfirmation}
      onClose={onClose}
      onShow={onShow}
      onDismiss={onDismiss}
      title={EntryComposerCopy.sheetTitle}
      header={header}
    >
      <KeyboardAwareScrollView ref={scrollRef}>{children}</KeyboardAwareScrollView>
    </NativeSelectionSheet>
  );
}
