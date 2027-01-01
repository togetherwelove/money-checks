import { useLayoutEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { FrequentEntryCopy as Copy } from "../../constants/frequentEntries";
import { AppLayout, SectionLayout } from "../../constants/layout";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { getNoteTextStyle } from "../../constants/uiStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { FrequentEntry } from "../../lib/frequentEntries";
import { SettingsGroup, SettingsHeading } from "../appSettings/SettingsGroup";
import { FrequentEntryRow } from "./FrequentEntryRow";
import type { FrequentEntryDragState } from "./useFrequentEntryDrag";

type Props = {
  saved: readonly FrequentEntry[];
  drag: FrequentEntryDragState;
  onMove: (from: number, to: number) => void;
  hasDraftAmount: boolean;
  onSelect: (entry: FrequentEntry, keepDraftAmount: boolean) => void;
  onRemove: (id: string) => void;
};

export function FrequentEntrySelection({
  saved,
  drag,
  hasDraftAmount,
  onSelect,
  onMove,
  onRemove,
}: Props) {
  useAppTheme();
  const [keepDraftAmount, setKeepDraftAmount] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const pending = useRef<FrequentEntry | null>(null);
  const amountLabel = hasDraftAmount ? Copy.keepAmount : Copy.enterAmount;
  useLayoutEffect(() => {
    setEditing(null);
    return () => {
      pending.current = null;
    };
  }, [saved]);
  useLayoutEffect(() => {
    if (drag.preview) setEditing(null);
  }, [drag.preview]);

  function confirmRemove(entry: FrequentEntry) {
    if (pending.current || drag.preview) return;
    pending.current = entry;
    const finish = (remove: boolean) => {
      if (pending.current !== entry) return;
      pending.current = null;
      setEditing(null);
      if (remove) onRemove(entry.id);
    };
    Alert.alert(
      Copy.removeTitle(entry.content || entry.category),
      Copy.removeMessage,
      [
        { text: Copy.cancel, style: "cancel", onPress: () => finish(false) },
        { text: Copy.delete, style: "destructive", onPress: () => finish(true) },
      ],
      { cancelable: true, onDismiss: () => finish(false) },
    );
  }
  return (
    <View style={SectionLayout.group}>
      <View style={SectionLayout.headingRow}>
        <SettingsHeading title={Copy.select} />
        {saved.length ? (
          <View style={styles.amountOption}>
            <Text accessible={false} style={[getNoteTextStyle(), styles.amountLabel]}>
              {amountLabel}
            </Text>
            <Switch
              {...getSwitchAppearance()}
              accessibilityLabel={amountLabel}
              value={keepDraftAmount}
              onValueChange={setKeepDraftAmount}
            />
          </View>
        ) : null}
      </View>
      {saved.length ? (
        <SettingsGroup>
          {saved.map((entry, index) => (
            <FrequentEntryRow
              key={entry.id}
              entry={entry}
              controls={{
                index,
                count: saved.length,
                drag,
                editing: editing === entry.id,
                onHold: () => setEditing((id) => (id === entry.id ? null : entry.id)),
                onRemove: () => confirmRemove(entry),
                onMove: (to) => onMove(index, to),
              }}
              onPress={() => {
                if (editing === entry.id) setEditing(null);
                else if (!drag.preview) onSelect(entry, keepDraftAmount);
              }}
            />
          ))}
        </SettingsGroup>
      ) : (
        <Text style={getNoteTextStyle()}>{Copy.noSaved}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  amountOption: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: AppLayout.compactGap,
  },
  amountLabel: { flexShrink: 1 },
});
