import { useState, type ReactNode } from "react";
import { EntryComposerCopy } from "../../constants/entryComposer";
import { finishTutorial, hasSeenTutorial } from "../../lib/screenTutorial";
import { KeyboardAwareScrollView } from "../KeyboardAwareScrollView";
import { NativeSelectionSheet } from "../NativeSelectionSheet";
import { ScreenTutorial } from "../tutorial/ScreenTutorial";

type Props = {
  children: ReactNode;
  isNewEntry: boolean;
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
  isNewEntry,
  visible,
  saving,
  requiresCloseConfirmation = false,
  onClose,
  onShow,
  onDismiss,
  header,
}: Props) {
  const [guiding, setGuiding] = useState(false);
  const startEditing = () => {
    setGuiding(false);
    onShow?.();
  };
  return (
    <NativeSelectionSheet
      isOpen={visible}
      dismissible={!saving}
      requiresCloseConfirmation={requiresCloseConfirmation || guiding}
      onClose={() => {
        if (!guiding) return onClose();
        finishTutorial("entry");
        startEditing();
      }}
      onShow={() => {
        // Defer the composer's normal keyboard focus until the last step or skip.
        if (isNewEntry && !hasSeenTutorial("entry")) setGuiding(true);
        else startEditing();
      }}
      onDismiss={() => {
        setGuiding(false);
        onDismiss?.();
      }}
      title={EntryComposerCopy.sheetTitle}
      header={header}
    >
      <KeyboardAwareScrollView>{children}</KeyboardAwareScrollView>
      {visible && guiding ? <ScreenTutorial screen="entry" onFinish={startEditing} /> : null}
    </NativeSelectionSheet>
  );
}
