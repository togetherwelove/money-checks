import { createThemeValue } from "../../lib/appTheme";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useRef, type RefObject, type ReactNode } from "react";
import { Feather } from "../AppIcons";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";

import { useAppGuides } from "../../contexts/AppGuides";
import { tutorialSteps } from "../../lib/operations/tutorial";
import { CATEGORY_OPTIONS } from "../../constants/categories";
import { AppLayout, SectionLayout } from "../../constants/layout";
import { getAppColors } from "../../constants/colors";
import { EntryComposerCopy as Copy, EntryComposerUi as Ui } from "../../constants/entryComposer";
import { getEntryInputGroupStyle } from "../../constants/entryDetailStyles";
import { EntryRegistrationCopy } from "../../constants/entryRegistration";
import { getUnderlineFormInputTextStyle } from "../../constants/uiStyles";
import type { useAssetLinkOptions } from "../../hooks/useAssetLinkOptions";
import type { useEntryComposer } from "../../hooks/useEntryComposer";
import type { CategoryHistory } from "../../lib/categoryFrequency";
import {
  collapsedEntryDetails,
  type getEntryComposerInvalidField,
} from "../../utils/entryComposer";
import { formatDecimalAmountInput, sanitizeEntryAmount } from "../../utils/amount";
import { CategorySelector } from "../CategorySelector";
import { EntryTypeToggleButton } from "../EntryTypeToggleButton";
import { EntryComposerDetails } from "./EntryComposerDetails";
import { EntryAssetLinkFields } from "./EntryAssetLinkFields";
import { AssetLinkConfig } from "../../constants/assetLink";
import { ONE_TIME_INSTALLMENT_MONTHS } from "../../utils/ledgerEntries";

type Props = {
  visible: boolean;
  composer: ReturnType<typeof useEntryComposer>;
  assetOptions: ReturnType<typeof useAssetLinkOptions>;
  cashShortcut: boolean;
  paymentAssetField?: ReactNode;
  categoryHistory?: CategoryHistory;
  onCategoryDragChange?: (active: boolean) => void;
  invalidField: ReturnType<typeof getEntryComposerInvalidField>;
  bookId: string | null;
  disabled: boolean;
  editing: boolean;
  inputRef: RefObject<TextInputInstance | null>;
  contentInputRef?: RefObject<TextInputInstance | null>;
  onChangeText?: () => void;
  onConvert?: () => void;
  editingEntryId?: string;
  frequentEntriesControl?: ReactNode;
  showEntryHints?: boolean;
  detailsExpanded: boolean;
  detailsRequired: boolean;
  onChangeDetailsExpanded: (expanded: boolean) => void;
};

export function EntryComposerForm({
  visible,
  composer,
  assetOptions,
  cashShortcut = false,
  paymentAssetField,
  categoryHistory,
  onCategoryDragChange,
  invalidField,
  bookId,
  disabled,
  editing,
  inputRef,
  contentInputRef: providedContentInputRef,
  onChangeText,
  onConvert,
  editingEntryId,
  frequentEntriesControl,
  showEntryHints,
  detailsExpanded,
  detailsRequired,
  onChangeDetailsExpanded,
}: Props) {
  const styles = getStyles();
  const colorScheme = useAppTheme();
  const { draft, update } = composer;
  const fallbackContentInputRef = useRef<TextInputInstance>(null);
  const contentInputRef = providedContentInputRef ?? fallbackContentInputRef;
  const noteInputRef = useRef<TextInputInstance>(null);
  const expanded = detailsRequired || detailsExpanded;
  const summary = expanded ? "" : collapsedEntryDetails(draft, composer.userId, cashShortcut);
  const assetFields = (
    <EntryAssetLinkFields
      composer={composer}
      options={assetOptions}
      cashShortcut={cashShortcut}
      visible={visible && (expanded || cashShortcut)}
      disabled={disabled}
      editingEntryId={editingEntryId}
    />
  );
  const guides = useAppGuides();
  const hasFields = Boolean(draft.amount || draft.content || draft.categoryId);
  const firstStep =
    showEntryHints && (!hasFields || invalidField === null)
      ? tutorialSteps(guides.tutorial, { screen: "entry" }).find(
          (step) => step.target === (hasFields ? "save" : "entryFields"),
        )
      : undefined;
  function renderField(field: "amount" | "content" | "note") {
    const label =
      field === "amount"
        ? Copy.amount
        : field === "content"
          ? EntryRegistrationCopy.contentLabel
          : EntryRegistrationCopy.noteLabel;
    const fieldRef =
      field === "amount" ? inputRef : field === "content" ? contentInputRef : noteInputRef;
    const input = (
      <TextInput
        key={field}
        ref={fieldRef}
        accessibilityLabel={label}
        editable={!disabled}
        keyboardAppearance={colorScheme}
        keyboardType={field === "amount" ? "decimal-pad" : "default"}
        multiline={field !== "amount"}
        returnKeyType={field === "amount" ? "next" : field === "content" ? "done" : "default"}
        submitBehavior={
          field === "amount" ? "submit" : field === "content" ? "blurAndSubmit" : "newline"
        }
        inputAccessoryViewButtonLabel={field === "amount" ? Copy.nextContent : undefined}
        onSubmitEditing={() => {
          if (disabled) return;
          if (field === "amount") contentInputRef.current?.focus();
        }}
        placeholder={
          field === "amount"
            ? Copy.amount
            : field === "content"
              ? EntryRegistrationCopy.contentPlaceholder
              : EntryRegistrationCopy.notePlaceholder
        }
        placeholderTextColor={getAppColors().mutedText}
        style={field === "amount" && draft.amount ? styles.amountInput : styles.input}
        value={field === "amount" ? formatDecimalAmountInput(draft.amount) : draft[field]}
        onChangeText={(value) => {
          if (disabled) return;
          onChangeText?.();
          update(field, field === "amount" ? sanitizeEntryAmount(value, draft) : value);
        }}
      />
    );
    const clearLabel =
      field === "amount"
        ? EntryRegistrationCopy.amountClearAccessibilityLabel
        : field === "content"
          ? EntryRegistrationCopy.contentClearAccessibilityLabel
          : Copy.clearNote;
    return (
      <View key={field} style={field === "amount" ? styles.amountRow : styles.fieldRow}>
        {input}
        {draft[field] ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            accessibilityState={{ disabled }}
            disabled={disabled}
            style={styles.inputAction}
            onPress={() => {
              if (disabled) return;
              onChangeText?.();
              update(field, "");
              fieldRef.current?.focus();
            }}
          >
            <Feather name="x-circle" size={Ui.cancelIconSize} color={getAppColors().mutedText} />
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.form}>
      <View style={styles.toolbar}>
        <View {...tutorialTargets.entryType} style={styles.typeControl}>
          <EntryTypeToggleButton
            selectedType={draft.type}
            disabled={disabled}
            onSelectType={(type) => {
              if (disabled || type === draft.type) return;
              update("type", type);
              update("category", "");
              update("categoryId", "");
            }}
          />
        </View>
        {frequentEntriesControl}
      </View>
      <View {...tutorialTargets.entryFields} style={styles.inputGroup}>
        {renderField("amount")}
        <View style={styles.divider} />
        {renderField("content")}
      </View>
      {cashShortcut ? (paymentAssetField ?? assetFields) : null}
      <CategorySelector
        key={composer.userId}
        userId={composer.userId}
        history={categoryHistory}
        disabled={disabled || !visible}
        onDragChange={onCategoryDragChange}
        hint={firstStep?.title ?? (hasFields ? entryHint(invalidField) : undefined)}
        title={EntryRegistrationCopy.categoryLabel}
        bookId={bookId}
        categories={CATEGORY_OPTIONS[draft.type]}
        entryType={draft.type}
        selectedCategoryId={draft.categoryId}
        onSelectCategory={(category) => {
          if (disabled) return;
          if (category?.id === AssetLinkConfig.loanCategoryId) {
            if (!editing) update("installmentMonths", ONE_TIME_INSTALLMENT_MONTHS);
            onChangeDetailsExpanded(true);
          }
          update("category", category?.label ?? "");
          update("categoryId", category?.id ?? "");
        }}
      />
      <View style={styles.inputGroup}>{renderField("note")}</View>
      <View style={SectionLayout.group}>
        {detailsRequired ? (
          <Text accessibilityRole="header" style={styles.detailsLabel}>
            {Copy.details}
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={Copy.details}
            accessibilityValue={summary ? { text: summary } : undefined}
            accessibilityState={{ disabled, expanded }}
            disabled={disabled}
            style={styles.detailsToggle}
            onPress={() => {
              if (disabled) return;
              Keyboard.dismiss();
              onChangeDetailsExpanded(!expanded);
            }}
          >
            <Text style={styles.detailsLabel}>{Copy.details}</Text>
            <Feather
              name={expanded ? "chevron-up" : "chevron-down"}
              size={Ui.cancelIconSize}
              color={getAppColors().primary}
            />
            {summary ? (
              <Text numberOfLines={1} style={styles.detailsSummary}>
                {summary}
              </Text>
            ) : null}
          </Pressable>
        )}
        {expanded || draft.categoryId === AssetLinkConfig.loanCategoryId ? (
          <EntryComposerDetails
            composer={composer}
            editing={editing}
            onConvert={onConvert}
            showDate={false}
            expanded={expanded}
          >
            {cashShortcut ? null : assetFields}
          </EntryComposerDetails>
        ) : null}
      </View>
    </View>
  );
}

function entryHint(field: Props["invalidField"]) {
  if (field === "category") return EntryRegistrationCopy.categoryRequired;
  if (field === "amount") return EntryRegistrationCopy.amountRequired;
  if (field === "content") return EntryRegistrationCopy.contentRequired;
}

const getStyles = createThemeValue(() => {
  const input = {
    ...getUnderlineFormInputTextStyle(),
    flex: 1,
    minWidth: 0,
    borderBottomWidth: 0,
    minHeight: Ui.fieldHeight,
    fontSize: Ui.sheetFieldFontSize,
    lineHeight: Ui.sheetFieldLineHeight,
    paddingVertical: Ui.sheetTextFieldVerticalPadding,
  };
  const fieldRow = {
    flexDirection: "row",
    alignItems: "center",
    gap: AppLayout.compactGap,
  } as const;
  return StyleSheet.create({
    toolbar: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: AppLayout.cardGap,
    },
    typeControl: { width: Ui.sheetTypePickerWidth, maxWidth: "100%" },
    form: { gap: Ui.sheetSectionGap },
    detailsToggle: {
      minHeight: Ui.fieldHeight,
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.compactGap,
    },
    detailsLabel: { fontSize: Ui.fontSize, fontWeight: "600", color: getAppColors().primary },
    detailsSummary: {
      flex: 1,
      textAlign: "right",
      fontSize: Ui.detailsFontSize,
      color: getAppColors().mutedText,
    },
    inputGroup: getEntryInputGroupStyle(),
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: getAppColors().border },
    input,
    amountInput: {
      ...input,
      fontSize: Ui.sheetAmountFontSize,
      lineHeight: Ui.sheetAmountLineHeight,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    fieldRow,
    amountRow: {
      ...fieldRow,
      minHeight: Ui.sheetAmountLineHeight + Ui.sheetTextFieldVerticalPadding * 2,
    },
    inputAction: {
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
      minWidth: Ui.fieldHeight,
      minHeight: Ui.fieldHeight,
    },
  });
});
