import { EntryHeaderDatePicker } from "./EntryHeaderDatePicker";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { FrequentEntryPicker } from "./FrequentEntryPicker";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Alert, Keyboard } from "react-native";
import type { TextInputInstance } from "react-native";

import { CardSmsClipboardCopy } from "../../constants/cardSmsClipboard";
import {
  EntryComposerCopy as Copy,
  type EntryComposerUnavailableReason,
} from "../../constants/entryComposer";
import { EntryRegistrationCopy } from "../../constants/entryRegistration";
import { FrequentEntryCopy } from "../../constants/frequentEntries";
import { useEntryComposer } from "../../hooks/useEntryComposer";
import { useLedgerCategories } from "../../hooks/useLedgerCategories";
import {
  createDuplicateEntryDraft,
  type DuplicateEntrySource,
} from "../../utils/duplicateLedgerEntry";
import { showNativeToast } from "../../lib/nativeToast";
import { logAppError } from "../../lib/logAppError";
import type { LedgerEntry, LedgerEntryDraft } from "../../types/ledger";
import { recoverEntryEdit } from "./recoverEntryEdit";
import {
  getEntryComposerInvalidField,
  hasEntryComposerChanges,
  hasEntryComposerDetails,
  hasEntryComposerValues,
} from "../../utils/entryComposer";
import { EntryComposerPanel } from "./EntryComposerPanel";
import { EntryComposerSheet } from "./EntryComposerSheet";
import { EntryComposerHeader } from "./EntryComposerHeader";
import { EntryComposerForm } from "./EntryComposerForm";
import { InstallmentConversionModal } from "./InstallmentConversionModal";
import { InstallmentStatuses } from "../../constants/installments";
import { InstallmentConversionCopy } from "../../constants/installmentConversion";
import { appStorage } from "../../lib/appStorage";
import type { CategoryHistory } from "../../lib/categoryFrequency";
import { randomUUID } from "expo-crypto";
import {
  clearEntryComposerDraft,
  persistEntryComposerDraft,
} from "../../lib/entryComposerDraftStorage";
import { createRecentEntryAssetLink } from "../../lib/recentEntryAsset";

type Props = {
  sheet: { visible: boolean; onClose: () => void; onDismiss?: () => void };
  ref?: Ref<EntryComposerHandle>;
  onDismissClipboard?: () => void;
  bookId: string | null;
  categoryHistory?: CategoryHistory;
  selectedDate: string;
  userId: string;
  disabled: boolean;
  unavailableReason?: EntryComposerUnavailableReason;
  onSelectBook?: () => void;
  onSave: (
    draft: LedgerEntryDraft,
    sourceEntry?: LedgerEntry,
  ) => Promise<boolean | { latest: LedgerEntry }>;
  onEntryReviewChange?: (open: boolean) => void;
  onConverted?: () => void;
  onComplete?: () => void;
};

export type EntryComposerHandle = {
  isSaving: () => boolean;
  isBusy: () => boolean;
  focus: () => void;
  importDraft: (draft: LedgerEntryDraft) => void;
  editEntry: (entry: LedgerEntry) => void;
  duplicateEntry: (entry: LedgerEntry) => void;
  discardDeletedEntry: (entries: LedgerEntry[]) => void;
};

export function EntryComposer({
  ref,
  sheet,
  onDismissClipboard,
  bookId,
  categoryHistory,
  selectedDate,
  userId,
  disabled,
  unavailableReason,
  onSelectBook,
  onSave,
  onEntryReviewChange,
  onConverted,
  onComplete,
}: Props) {
  const [conversionOpen, setConversionOpen] = useState(false);
  const [sourceEntry, setSourceEntry] = useState<LedgerEntry | undefined>();
  const composer = useEntryComposer(bookId, selectedDate, userId);
  const categories = useLedgerCategories(bookId);
  const duplicationContext = useRef({ selectedDate, members: composer.members, categories });
  duplicationContext.current = { selectedDate, members: composer.members, categories };
  const { draft, setDraft } = composer;
  const clearDraft = () => {
    try {
      clearEntryComposerDraft(appStorage, userId, bookId, sourceEntry);
    } catch (error) {
      logAppError("EntryComposer", error, { step: "clear_draft" });
    }
  };
  useEffect(() => {
    try {
      if (sourceEntry && !hasEntryComposerChanges(draft, sourceEntry, userId)) {
        clearEntryComposerDraft(appStorage, userId, bookId, sourceEntry);
      } else {
        persistEntryComposerDraft(appStorage, userId, bookId, draft, selectedDate, sourceEntry);
      }
    } catch (error) {
      logAppError("EntryComposer", error, { step: "persist_draft" });
    }
  }, [bookId, draft, selectedDate, sourceEntry, userId]);
  const canLinkAssets = composer.members.some((member) => member.userId === userId);
  const requireLoan =
    composer.members.length === 0 || (composer.members.length === 1 && canLinkAssets);
  const discardAlertOpen = useRef(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const inputRef = useRef<TextInputInstance>(null);
  const contentInputRef = useRef<TextInputInstance>(null);
  const focusTargetRef = useRef(inputRef);
  const locked = disabled || saving;
  const defaultMemberId =
    composer.members.find((member) => member.userId === userId)?.userId ??
    composer.members[0]?.userId ??
    userId;
  const [detailsExpanded, setDetailsExpanded] = useState(() =>
    hasEntryComposerDetails(draft, defaultMemberId),
  );
  const replaceDraft = (next: LedgerEntryDraft) => {
    clearDraft();
    setDraft(next);
    setDetailsExpanded(hasEntryComposerDetails(next, defaultMemberId));
  };
  const resetDraft = (rememberAsset = false) => {
    clearDraft();
    composer.reset(rememberAsset);
    setDetailsExpanded(
      Boolean(rememberAsset ? draft.assetLink?.cashAssetId : composer.recentCashAssetId),
    );
  };
  const hasInput = (incomingDate?: string, keepDraftAmount = false) => {
    const baseDate = incomingDate === draft.date ? draft.date : selectedDate;
    return (
      Boolean(sourceEntry) ||
      hasEntryComposerValues(
        keepDraftAmount ? { ...draft, amount: "" } : draft,
        baseDate,
        defaultMemberId,
        composer.recentCashAssetId,
      )
    );
  };
  const hasCloseValues = sourceEntry
    ? hasEntryComposerChanges(draft, sourceEntry, userId)
    : hasInput();
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const sheetVisible = sheet.visible;
  const sheetVisibleRef = useRef(sheetVisible);
  sheetVisibleRef.current = sheetVisible;
  const sheetPresented = useRef(false);

  const duplicateEntry = (entry: DuplicateEntrySource, date?: string, keepDraftAmount = false) => {
    if (locked || savingRef.current) return;
    const apply = () => {
      if (!mounted.current || lockedRef.current || savingRef.current) return;
      const context = duplicationContext.current;
      const copied = createDuplicateEntryDraft(
        entry,
        date ?? context.selectedDate,
        userId,
        context.members,
        context.categories,
      );
      if (keepDraftAmount) copied.amount = draft.amount;
      replaceDraft(copied);
      focusTargetRef.current = inputRef;
      setSourceEntry(undefined);
      onEntryReviewChange?.(true);
      onDismissClipboard?.();
      if (
        keepDraftAmount &&
        !Number(copied.amount) &&
        sheetPresented.current &&
        sheetVisibleRef.current
      )
        inputRef.current?.focus();
      else Keyboard.dismiss();
      if (
        !copied.categoryId ||
        copied.targetMemberId !== (entry.targetMemberId ?? entry.authorId ?? userId)
      ) {
        showNativeToast(Copy.duplicateAdjustedMessage);
      }
    };
    if (!hasInput(date, keepDraftAmount)) {
      apply();
      return;
    }
    Alert.alert(
      Copy.replaceDuplicateTitle,
      keepDraftAmount ? FrequentEntryCopy.replaceDetails : Copy.replaceDuplicateMessage,
      [
        { text: CardSmsClipboardCopy.keepAction, style: "cancel" },
        { text: Copy.duplicate, style: "destructive", onPress: apply },
      ],
    );
  };

  const openEntry = (entry: LedgerEntry) => {
    recoverEntryEdit(userId, bookId, entry, (next) => {
      if (!mounted.current) return;
      if (sourceEntry?.id !== entry.id) clearDraft();
      setDraft(next);
      setDetailsExpanded(hasEntryComposerDetails(next, defaultMemberId));
      focusTargetRef.current = inputRef;
      setSourceEntry(entry);
      onEntryReviewChange?.(true);
      onDismissClipboard?.();
      Keyboard.dismiss();
    });
  };

  useImperativeHandle(ref, () => ({
    isSaving: () => savingRef.current,
    isBusy: () => hasInput() || savingRef.current,
    focus: () => {
      if (!locked) focusTargetRef.current.current?.focus();
    },
    discardDeletedEntry: (entries) => {
      if (!sourceEntry || !entries.some((entry) => entry.id === sourceEntry.id)) return;
      resetDraft();
      setSourceEntry(undefined);
      onEntryReviewChange?.(false);
      Keyboard.dismiss();
    },
    editEntry: (entry) => {
      if (locked || savingRef.current || sourceEntry?.id === entry.id) return;
      const apply = () => {
        if (!mounted.current || lockedRef.current || savingRef.current) return;
        openEntry(entry);
      };
      if (!hasInput(entry.date)) {
        apply();
        return;
      }
      Alert.alert(Copy.replaceEditTitle, Copy.replaceEditMessage, [
        { text: CardSmsClipboardCopy.keepAction, style: "cancel" },
        { text: Copy.replaceEditAction, style: "destructive", onPress: apply },
      ]);
    },
    importDraft: (imported) => {
      if (locked || savingRef.current) return;
      const apply = () => {
        if (!mounted.current || lockedRef.current || savingRef.current) return;
        const member =
          composer.members.find((item) => item.userId === userId) ?? composer.members[0];
        replaceDraft({
          ...imported,
          assetLink:
            imported.installmentMonths > 1
              ? undefined
              : (imported.assetLink ??
                createRecentEntryAssetLink(composer.recentCashAssetId ?? null)),
          targetMemberId: member?.userId ?? userId,
          targetMemberName: member?.displayName,
        });
        focusTargetRef.current = contentInputRef;
        setSourceEntry(undefined);
        onEntryReviewChange?.(false);
        if (sheetPresented.current && sheetVisibleRef.current) contentInputRef.current?.focus();
      };
      if (!hasInput(imported.date)) {
        apply();
        return;
      }
      Alert.alert(CardSmsClipboardCopy.replaceTitle, CardSmsClipboardCopy.replaceMessage, [
        { text: CardSmsClipboardCopy.keepAction, style: "cancel" },
        { text: CardSmsClipboardCopy.replaceAction, style: "destructive", onPress: apply },
      ]);
    },
    duplicateEntry,
  }));
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (locked) Keyboard.dismiss();
  }, [locked]);

  useEffect(() => {
    if (sheetVisible === false) {
      sheetPresented.current = false;
      inputRef.current?.blur();
      contentInputRef.current?.blur();
      focusTargetRef.current = inputRef;
      Keyboard.dismiss();
    } else if (sheetVisible && sheetPresented.current && !locked) {
      focusTargetRef.current.current?.focus();
    }
  }, [sheetVisible, locked]);

  const requestDiscard = (afterDiscard?: () => void, allowDisabled = false) => {
    if (
      (!allowDisabled && lockedRef.current) ||
      savingRef.current ||
      !mounted.current ||
      discardAlertOpen.current
    )
      return;
    discardAlertOpen.current = true;
    let resolved = false;
    const close = () => {
      if (resolved) return false;
      resolved = true;
      discardAlertOpen.current = false;
      return true;
    };
    Alert.alert(
      EntryRegistrationCopy.discardChangesTitle,
      EntryRegistrationCopy.discardChangesMessage,
      [
        { text: EntryRegistrationCopy.discardChangesCancelAction, style: "cancel", onPress: close },
        {
          text: EntryRegistrationCopy.discardChangesConfirmAction,
          style: "destructive",
          onPress: () => {
            if (close() && discard(allowDisabled)) afterDiscard?.();
          },
        },
      ],
      { cancelable: true, onDismiss: close },
    );
  };
  const discard = (allowDisabled = false) => {
    if (!mounted.current || (!allowDisabled && lockedRef.current) || savingRef.current)
      return false;
    Keyboard.dismiss();
    resetDraft();
    focusTargetRef.current = inputRef;
    setSourceEntry(undefined);
    onEntryReviewChange?.(false);
    return true;
  };
  const dismissSheet = () => {
    if (!mounted.current || savingRef.current) return;
    sheetPresented.current = false;
    sheetVisibleRef.current = false;
    inputRef.current?.blur();
    contentInputRef.current?.blur();
    focusTargetRef.current = inputRef;
    Keyboard.dismiss();
    sheet.onClose();
  };
  const requestClose = () => {
    if (!mounted.current || savingRef.current) return;
    if (hasCloseValues) requestDiscard(dismissSheet, true);
    else {
      if (sourceEntry) discard(true);
      else setDetailsExpanded(hasEntryComposerDetails(draft, defaultMemberId));
      dismissSheet();
    }
  };
  const invalidField = getEntryComposerInvalidField(draft, requireLoan);
  const saveDisabled = locked || Boolean(invalidField);
  const save = async () => {
    if (saveDisabled || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    Keyboard.dismiss();
    try {
      const pending = {
        ...draft,
        requestId:
          draft.requestId ?? (sourceEntry ? undefined : draft.assetLink?.requestId) ?? randomUUID(),
        photoAttachments: draft.photoAttachments.map((photo) =>
          photo.id || photo.uploadId ? photo : { ...photo, uploadId: randomUUID() },
        ),
      };
      try {
        persistEntryComposerDraft(appStorage, userId, bookId, pending, selectedDate, sourceEntry);
      } catch (error) {
        logAppError("EntryComposer", error, { step: "persist_pending_save" });
        showNativeToast(EntryRegistrationCopy.draftStorageError);
        return;
      }
      setDraft(pending);
      const result = await onSave(pending, sourceEntry);
      if (typeof result === "object") {
        if (mounted.current) openEntry(result.latest);
        return;
      }
      if (result) {
        if (!mounted.current) return;
        resetDraft(!sourceEntry);
        setSourceEntry(undefined);
        onEntryReviewChange?.(false);
        onComplete?.();
        showNativeToast(
          sourceEntry
            ? EntryRegistrationCopy.saveUpdateSuccess
            : EntryRegistrationCopy.saveCreateSuccess,
        );
      }
    } catch {
      showNativeToast(EntryRegistrationCopy.saveError);
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  };
  const content = (
    <EntryComposerPanel
      disabled={disabled}
      saving={saving}
      unavailableReason={unavailableReason}
      onSelectBook={onSelectBook}
    >
      {conversionOpen && bookId && sourceEntry?.installmentGroupId ? (
        <InstallmentConversionModal
          bookId={bookId}
          groupId={sourceEntry.installmentGroupId}
          onClose={() => setConversionOpen(false)}
          onConverted={() => {
            setConversionOpen(false);
            discard();
            showNativeToast(InstallmentConversionCopy.success);
            onConverted?.();
          }}
        />
      ) : null}
      <EntryComposerForm
        categoryHistory={categoryHistory}
        invalidField={invalidField}
        detailsExpanded={detailsExpanded}
        detailsRequired={invalidField === "assetLink"}
        onChangeDetailsExpanded={setDetailsExpanded}
        frequentEntriesControl={
          !sourceEntry && bookId ? (
            <FrequentEntryPicker
              userId={userId}
              bookId={bookId}
              visible={sheet.visible}
              disabled={locked}
              hasDraftAmount={Number(draft.amount) > 0}
              onSelect={(entry, keepDraftAmount) =>
                duplicateEntry(entry, draft.date, keepDraftAmount)
              }
            />
          ) : null
        }
        composer={composer}
        bookId={bookId}
        disabled={locked}
        visible={sheet.visible}
        editingEntryId={sourceEntry?.id}
        editing={Boolean(sourceEntry)}
        inputRef={inputRef}
        contentInputRef={contentInputRef}
        onChangeText={onDismissClipboard}
        onConvert={
          sourceEntry?.installmentGroupId &&
          sourceEntry.type === "expense" &&
          sourceEntry.installmentStatus !== InstallmentStatuses.prepaid
            ? () => setConversionOpen(true)
            : undefined
        }
      />
    </EntryComposerPanel>
  );
  return (
    <EntryComposerSheet
      isNewEntry={!sourceEntry}
      visible={sheet.visible}
      saving={saving}
      requiresCloseConfirmation={Boolean(hasCloseValues)}
      onDismiss={sheet.onDismiss}
      onShow={() => {
        if (!sheetVisibleRef.current) return;
        sheetPresented.current = true;
        if (!lockedRef.current) focusTargetRef.current.current?.focus();
      }}
      onClose={requestClose}
      header={
        <EntryComposerHeader
          actionRef={tutorialTargets.save.ref}
          centerContent={
            <EntryHeaderDatePicker
              selectedDate={draft.date}
              disabled={locked}
              onSelectDate={(date) => {
                if (!locked) composer.update("date", date);
              }}
            />
          }
          saving={saving}
          actionDisabled={saveDisabled}
          actionLabel={saving ? Copy.saving : sourceEntry ? Copy.saveEdit : Copy.save}
          onAction={save}
          onClose={requestClose}
        />
      }
    >
      {content}
    </EntryComposerSheet>
  );
}
