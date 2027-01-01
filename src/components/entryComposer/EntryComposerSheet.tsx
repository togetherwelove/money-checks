import type { ReactNode, Ref } from "react";
import type { ScrollViewInstance } from "react-native";
import { EntryComposerCopy } from "../../constants/entryComposer";
import { finishTutorial, hasSeenTutorial } from "../../lib/screenTutorial";
import { KeyboardAwareScrollView } from "../KeyboardAwareScrollView";
import { EntrySheetFrame } from "./EntrySheetFrame";

type Props = {
  children: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  isNewEntry: boolean;
  visible: boolean;
  saving: boolean;
  draggingCategory?: boolean;
  requiresCloseConfirmation?: boolean;
  onClose: () => void;
  onShow?: (showHints: boolean) => void;
  onDismiss?: () => void;
  header?: ReactNode;
};

// EntryComposer owns the draft outside the modal's mount/unmount lifecycle.
export function EntryComposerSheet({
  children,
  scrollRef,
  isNewEntry,
  visible,
  saving,
  draggingCategory = false,
  requiresCloseConfirmation = false,
  onClose,
  onShow,
  onDismiss,
  header,
}: Props) {
  return (
    <EntrySheetFrame
      isOpen={visible}
      dismissible={!saving && !draggingCategory}
      requiresCloseConfirmation={requiresCloseConfirmation}
      onClose={onClose}
      onShow={() => {
        if (!visible) return;
        const showHints = isNewEntry && !hasSeenTutorial("entry");
        if (showHints) finishTutorial("entry");
        onShow?.(showHints);
      }}
      onDismiss={onDismiss}
      title={EntryComposerCopy.sheetTitle}
      header={header}
    >
      <KeyboardAwareScrollView ref={scrollRef} scrollEnabled={!draggingCategory}>
        {children}
      </KeyboardAwareScrollView>
    </EntrySheetFrame>
  );
}
