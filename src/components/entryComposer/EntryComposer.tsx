import { EntryHeaderDatePicker } from "./EntryHeaderDatePicker";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { FrequentEntryPicker } from "./FrequentEntryPicker";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Alert, Keyboard } from "react-native";
import type { ScrollViewInstance, TextInputInstance } from "react-native";
import { ActionButton } from "../ActionButton";

import { CardSmsClipboardCopy } from "../../constants/cardSmsClipboard";
import {
  EntryComposerCopy as Copy,
  type EntryComposerUnavailableReason,
} from "../../constants/entryComposer";
import { buildEntryCreatedMessage, EntryRegistrationCopy } from "../../constants/entryRegistration";
import { FrequentEntryCopy } from "../../constants/frequentEntries";
import { useEntryComposer } from "../../hooks/useEntryComposer";
import type { useEntryMembers } from "../../hooks/useEntryMembers";
import { useAssetLinkOptions } from "../../hooks/useAssetLinkOptions";
import { AssetLinkConfig, AssetLinkCopy } from "../../constants/assetLink";
import { PaymentAssetCopy } from "../../constants/paymentAssets";
import { AssetConfig } from "../../constants/assets";
import { resolveDisplayCurrency } from "../../lib/currencyPreference";
import { ONE_TIME_INSTALLMENT_MONTHS } from "../../utils/ledgerEntries";
import { toIsoDate } from "../../utils/calendar";
import { useLedgerCategories } from "../../hooks/useLedgerCategories";
import {
  createDuplicateEntryDraft,
  type DuplicateEntrySource,
} from "../../utils/duplicateLedgerEntry";
import { showNativeToast } from "../../lib/nativeToast";
import { paymentDraft } from "../../lib/payments/paymentDraft";
import {
  applyPaymentAsset,
  commitPaymentAssetRule,
  paymentAssetState,
  paymentCashAssets,
} from "../../lib/payments/paymentAssets";
import type { PaymentAssetSettings } from "../../types/paymentAsset";
import { PaymentAssetField } from "./PaymentAssetField";
import type { Payment } from "../../lib/payments/parsePayment";
import { useEntryDraftPersistence } from "../../hooks/useEntryDraftPersistence";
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
import type { CategoryHistory } from "../../lib/categoryFrequency";
import { createRecentEntryAssetLink } from "../../lib/recentEntryAsset";

type Props = {
  sheet: { visible: boolean; onClose: () => void; onDismiss?: () => void };
  ref?: Ref<EntryComposerHandle>;
  onDismissClipboard?: () => void;
  bookId: string | null;
  categoryHistory?: CategoryHistory;
  paymentAssets?: PaymentAssetSettings;
  memberOptions: ReturnType<typeof useEntryMembers>;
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
  importPayment: (payment: Payment, entries: LedgerEntry[]) => boolean;
  quickPaymentDraft: (payment: Payment, entries: LedgerEntry[]) => LedgerEntryDraft | undefined;
  editEntry: (entry: LedgerEntry) => void;
  duplicateEntry: (entry: LedgerEntry) => void;
  discardDeletedEntry: (entries: LedgerEntry[]) => void;
};

export function EntryComposer({
  ref,
  sheet,
  onDismissClipboard,
  bookId,
  memberOptions,
  categoryHistory,
  paymentAssets,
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
  const [draggingCategory, setDraggingCategory] = useState(false);
  const [conversionOpen, setConversionOpen] = useState(false);
  const [showEntryHints, setShowEntryHints] = useState(false);
  const [continuation, setContinuation] = useState<Pick<LedgerEntryDraft, "date" | "type">>();
  const [sourceEntry, setSourceEntry] = useState<LedgerEntry | undefined>();
  const composer = useEntryComposer(bookId, selectedDate, userId, memberOptions);
  const categories = useLedgerCategories(bookId);
  const duplicationContext = useRef({ selectedDate, members: composer.members, categories });
  duplicationContext.current = { selectedDate, members: composer.members, categories };
  const { draft, setDraft } = composer;
  const canLinkAssets = composer.members.some((member) => member.userId === userId);
  const requireLoan =
    composer.members.length === 0 || (composer.members.length === 1 && canLinkAssets);
  const discardAlertOpen = useRef(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const currentDraft = useRef(draft);
  currentDraft.current = draft;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const contentInputRef = useRef<TextInputInstance>(null);
  const focusTargetRef = useRef(inputRef);
  const locked = disabled || saving;
  const defaultMemberId =
    composer.members.find((member) => member.userId === userId)?.userId ??
    composer.members[0]?.userId ??
    userId;
  const [detailsExpanded, setDetailsExpanded] = useState(() =>
    hasEntryComposerDetails(draft, defaultMemberId, composer.recentCashAssetId),
  );
  const hasInput = (incomingDate?: string, keepDraftAmount = false) => {
    const baseDate =
      incomingDate === draft.date ? draft.date : (continuation?.date ?? selectedDate);
    return (
      Boolean(sourceEntry) ||
      hasEntryComposerValues(
        keepDraftAmount ? { ...draft, amount: "" } : draft,
        baseDate,
        defaultMemberId,
        composer.recentCashAssetId,
        continuation?.type,
      )
    );
  };
  const hasCloseValues = sourceEntry
    ? hasEntryComposerChanges(draft, sourceEntry, userId)
    : hasInput();
  const { clearDraft, prepareSave, persistImport } = useEntryDraftPersistence({
    userId,
    bookId,
    selectedDate,
    draft,
    sourceEntry,
    isPristine: Boolean(sourceEntry || continuation) && !hasCloseValues,
  });
  const replaceDraft = (next: LedgerEntryDraft) => {
    clearDraft();
    setDraft(next);
    setDetailsExpanded(hasEntryComposerDetails(next, defaultMemberId, composer.recentCashAssetId));
  };
  const resetDraft = (rememberAsset = false, next?: Pick<LedgerEntryDraft, "date" | "type">) => {
    clearDraft();
    setContinuation(next);
    composer.reset(rememberAsset, next);
    setDetailsExpanded(false);
  };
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
    quickPaymentDraft: (payment, entries) => {
      if (
        lockedRef.current ||
        savingRef.current ||
        sheetVisibleRef.current ||
        !bookId ||
        hasInput() ||
        composer.targetMemberMissing ||
        (!canLinkAssets && !composer.membersLoading) ||
        resolveDisplayCurrency() !== AssetConfig.currency
      )
        return;
      return paymentDraft(payment, userId, entries, categories, true);
    },
    importPayment: (payment, entries) => {
      if (lockedRef.current || savingRef.current || sheetVisibleRef.current || !bookId)
        return false;
      if (!sourceEntry && draft.requestId === payment.id) return true;
      if (hasInput()) return false;
      const next = paymentDraft(payment, userId, entries, categories);
      if (!next || !persistImport(next)) return false;
      setContinuation(undefined);
      setDraft(next);
      setDetailsExpanded(false);
      // The amount and merchant are already filled. Leave room for the account choices.
      Keyboard.dismiss();
      onEntryReviewChange?.(false);
      onDismissClipboard?.();
      return true;
    },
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
  const focusFrame = useRef<number | undefined>(undefined);
  // The native field can still be disabled while the new draft is being committed.
  const focusAfterLayout = () => {
    if (focusFrame.current !== undefined) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = requestAnimationFrame(() => {
      focusFrame.current = undefined;
      if (
        !mounted.current ||
        !sheetPresented.current ||
        !sheetVisibleRef.current ||
        lockedRef.current ||
        savingRef.current
      )
        return;
      if (!currentDraft.current.payment) focusTargetRef.current.current?.focus();
    });
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (focusFrame.current !== undefined) cancelAnimationFrame(focusFrame.current);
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
      focusAfterLayout();
    }
  }, [sheetVisible, locked, continuation]);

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
      if (sourceEntry || continuation) discard(true);
      else
        setDetailsExpanded(
          hasEntryComposerDetails(draft, defaultMemberId, composer.recentCashAssetId),
        );
      dismissSheet();
    }
  };
  const invalidField = getEntryComposerInvalidField(draft, requireLoan);
  const needsMembers =
    (!sourceEntry && composer.targetMemberMissing) ||
    ((composer.membersLoading || composer.membersFailed) &&
      Boolean(draft.assetLink || (draft.targetMemberId && draft.targetMemberId !== userId)));
  const cashShortcut = Boolean(
    !sourceEntry &&
      (draft.payment || (composer.recentCashAssetId && canLinkAssets)) &&
      draft.installmentMonths === ONE_TIME_INSTALLMENT_MONTHS &&
      draft.categoryId !== AssetLinkConfig.loanCategoryId &&
      !draft.assetLink?.loanAssetId,
  );
  const detailsRequired = invalidField === "assetLink" || needsMembers;
  const assetOptions = useAssetLinkOptions(
    bookId ?? undefined,
    sheetVisible && canLinkAssets && (cashShortcut || detailsRequired || detailsExpanded),
    sourceEntry || draft.categoryId === AssetLinkConfig.loanCategoryId ? "full" : "balances",
  );
  const cashId = draft.assetLink?.cashAssetId;
  const paymentState =
    cashShortcut && draft.payment && bookId
      ? paymentAssetState(
          draft,
          paymentCashAssets(assetOptions.portfolio.assets, userId, bookId),
          paymentAssets?.rules,
          composer.membersLoading || assetOptions.loading,
          resolveDisplayCurrency() !== AssetConfig.currency
            ? AssetLinkCopy.currency
            : composer.membersFailed || assetOptions.error
              ? AssetLinkCopy.loadError
              : !composer.membersLoading && !canLinkAssets
                ? AssetLinkCopy.personalOnly
                : undefined,
        )
      : undefined;
  // Never submit a remembered account until this book has confirmed it is still available.
  const unconfirmedCash =
    cashShortcut &&
    cashId &&
    (assetOptions.loading ||
      assetOptions.error ||
      resolveDisplayCurrency() !== AssetConfig.currency ||
      !assetOptions.portfolio.assets.some(
        (asset) => asset.id === cashId && asset.kind === "cash" && !asset.deleted_on,
      ));
  const saveDisabled =
    locked ||
    Boolean(invalidField) ||
    needsMembers ||
    Boolean(unconfirmedCash || paymentState?.blocked);
  const save = async (action: "close" | "continue") => {
    if (
      saveDisabled ||
      savingRef.current ||
      !mounted.current ||
      !sheetVisibleRef.current ||
      currentDraft.current !== draft ||
      (sourceEntry && action === "continue")
    )
      return;
    savingRef.current = true;
    setSaving(true);
    Keyboard.dismiss();
    try {
      const pending = prepareSave(paymentState?.selected);
      if (!pending) {
        showNativeToast(EntryRegistrationCopy.draftStorageError);
        return;
      }
      // Ignore a delayed press from the submitted form, even before the next render commits.
      currentDraft.current = pending;
      setDraft(pending);
      const result = await onSave(
        paymentState ? applyPaymentAsset(pending, paymentState.selected) : pending,
        sourceEntry,
      );
      if (typeof result === "object") {
        if (mounted.current) openEntry(result.latest);
        return;
      }
      if (result) {
        if (!mounted.current) return;
        const next = action === "continue" ? { date: pending.date, type: pending.type } : undefined;
        const ruleSaved =
          !paymentState || commitPaymentAssetRule(pending, paymentState, paymentAssets);
        resetDraft(!sourceEntry && !pending.payment, next);
        setSourceEntry(undefined);
        onEntryReviewChange?.(false);
        if (next) {
          if (pending.assetLink?.cashAssetId || paymentState?.account) assetOptions.retry();
          setShowEntryHints(false);
          focusTargetRef.current = inputRef;
          scrollRef.current?.scrollTo({ y: 0, animated: false });
        } else {
          onComplete?.();
        }
        showNativeToast(
          !ruleSaved
            ? PaymentAssetCopy.entryOnly
            : sourceEntry
              ? EntryRegistrationCopy.saveUpdateSuccess
              : buildEntryCreatedMessage(pending.date, toIsoDate(new Date())),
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
        showEntryHints={showEntryHints && !sourceEntry}
        categoryHistory={categoryHistory}
        onCategoryDragChange={setDraggingCategory}
        invalidField={invalidField}
        detailsExpanded={detailsExpanded}
        detailsRequired={detailsRequired}
        assetOptions={assetOptions}
        cashShortcut={cashShortcut}
        paymentAssetField={
          paymentState ? (
            <PaymentAssetField
              key={draft.requestId + draft.type}
              state={paymentState}
              draft={draft}
              disabled={locked}
              canRemember={Boolean(paymentAssets)}
              onChange={(payment) => composer.update("payment", payment)}
              retry={composer.membersFailed ? composer.retryMembers : assetOptions.retry}
            />
          ) : undefined
        }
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
      {!sourceEntry ? (
        <ActionButton
          fullWidth
          shape="capsule"
          label={EntryRegistrationCopy.saveAndContinue}
          disabled={saveDisabled}
          onPress={() => save("continue")}
        />
      ) : null}
    </EntryComposerPanel>
  );
  return (
    <EntryComposerSheet
      scrollRef={scrollRef}
      draggingCategory={draggingCategory}
      isNewEntry={!sourceEntry}
      visible={sheet.visible}
      saving={saving}
      requiresCloseConfirmation={Boolean(hasCloseValues)}
      onDismiss={sheet.onDismiss}
      onShow={(showHints) => {
        if (!sheetVisibleRef.current) return;
        setShowEntryHints(showHints);
        sheetPresented.current = true;
        if (!lockedRef.current) focusAfterLayout();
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
          onAction={() => save("close")}
          onClose={requestClose}
        />
      }
    >
      {content}
    </EntryComposerSheet>
  );
}
