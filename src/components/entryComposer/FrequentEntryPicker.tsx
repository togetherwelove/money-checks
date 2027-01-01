import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { getAppColors } from "../../constants/colors";
import { EntryComposerUi as Ui } from "../../constants/entryComposer";
import { FrequentEntryCopy as Copy } from "../../constants/frequentEntries";
import { AppLayout } from "../../constants/layout";
import { AppScrollBehavior } from "../../constants/scroll";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useSheetTransition } from "../../hooks/useSheetTransition";
import { appStorage } from "../../lib/appStorage";
import { createThemeValue } from "../../lib/appTheme";
import {
  addFrequentEntry,
  moveFrequentEntry,
  readFrequentEntries,
  removeFrequentEntry,
  type FrequentEntry,
} from "../../lib/frequentEntries";
import { showNativeToast } from "../../lib/nativeToast";
import type { LedgerEntry } from "../../types/ledger";
import { Feather } from "../AppIcons";
import { EntryComposerHeader } from "./EntryComposerHeader";
import { EntrySheetFrame } from "./EntrySheetFrame";
import { FrequentEntrySelection } from "./FrequentEntrySelection";
import { RecentFrequentEntryPicker } from "./RecentFrequentEntryPicker";
import { useFrequentEntryDrag } from "./useFrequentEntryDrag";

export function FrequentEntryPicker({
  userId,
  bookId,
  visible,
  disabled,
  hasDraftAmount,
  onSelect,
}: {
  userId: string;
  bookId: string;
  visible: boolean;
  disabled: boolean;
  hasDraftAmount: boolean;
  onSelect: (entry: FrequentEntry, keepDraftAmount: boolean) => void;
}) {
  useAppTheme();
  const styles = getStyles();
  const enabled = visible && !disabled;
  const sheet = useSheetTransition(enabled ? `${userId}:${bookId}` : undefined);
  const [saved, setSaved] = useState<FrequentEntry[]>([]);
  const drag = useFrequentEntryDrag(saved, sheet.isOpen);
  const close = () => {
    if (!drag.preview) sheet.setOpen(false);
  };

  function open() {
    if (!enabled || sheet.isPresented) return;
    try {
      setSaved(readFrequentEntries(appStorage, userId, bookId));
      sheet.setOpen(true);
    } catch {
      showNativeToast(Copy.readError);
    }
  }

  function add(entry: LedgerEntry) {
    if (!sheet.isOpen || drag.preview) return;
    try {
      const added = addFrequentEntry(appStorage, userId, bookId, entry);
      setSaved(readFrequentEntries(appStorage, userId, bookId));
      showNativeToast(added ? Copy.added : Copy.exists);
    } catch {
      showNativeToast(Copy.error);
    }
  }

  function move(from: number, to: number) {
    if (!sheet.isOpen || from === to || !saved[from] || !saved[to]) return;
    try {
      setSaved(moveFrequentEntry(appStorage, userId, bookId, saved[from].id, saved[to].id));
    } catch {
      showNativeToast(Copy.error);
    }
  }

  function remove(id: string) {
    if (!sheet.isOpen) return;
    try {
      removeFrequentEntry(appStorage, userId, bookId, id);
      setSaved((items) => items.filter((item) => item.id !== id));
      showNativeToast(Copy.removed);
    } catch {
      showNativeToast(Copy.error);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={Copy.title}
        accessibilityState={{ expanded: sheet.isOpen, disabled: !enabled }}
        disabled={!enabled || sheet.isPresented}
        onPress={open}
        style={[styles.trigger, !enabled && styles.disabled]}
      >
        <Text style={styles.link}>{Copy.title}</Text>
        <Feather
          name={sheet.isOpen ? "chevron-up" : "chevron-down"}
          size={Ui.bookDropdownIconSize}
          color={getAppColors().primary}
        />
      </Pressable>
      {sheet.isPresented ? (
        <EntrySheetFrame
          isOpen={sheet.isOpen}
          title={Copy.title}
          header={<EntryComposerHeader title={Copy.title} onClose={close} />}
          dismissible={!drag.preview}
          onClose={close}
          onDismiss={sheet.onDismiss}
        >
          <ScrollView
            ref={drag.scroll}
            {...AppScrollBehavior}
            {...drag.scrollProps}
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={false}
            contentContainerStyle={[styles.content, getSettingsGroupStyles().sections]}
          >
            <FrequentEntrySelection
              saved={saved}
              hasDraftAmount={hasDraftAmount}
              drag={drag}
              onMove={move}
              onRemove={remove}
              onSelect={(entry, keepAmount) => {
                if (sheet.isOpen && !drag.preview)
                  sheet.closeAfterDismiss(() => onSelect(entry, keepAmount));
              }}
            />
            <RecentFrequentEntryPicker bookId={bookId} saved={saved} onAdd={add} />
          </ScrollView>
        </EntrySheetFrame>
      ) : null}
    </>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    content: { padding: AppLayout.cardContentPadding },
    trigger: {
      minHeight: Ui.fieldHeight,
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.compactGap,
    },
    link: { color: getAppColors().primary, fontSize: Ui.fontSize },
    disabled: { opacity: Ui.disabledOpacity },
  }),
);
