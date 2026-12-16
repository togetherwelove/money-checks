import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { AppMessages } from "../../constants/messages";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { ShareLedgerMessages } from "../../constants/shareLedgerMessages";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { copyLedgerShareCode } from "../../lib/copyLedgerShareCode";
import { tutorialTargets } from "../../lib/tutorialTargets";
import type { LedgerBook } from "../../types/ledgerBook";
import { SettingsIconButton } from "../appSettings/SettingsIconButton";

type SharedLedgerBookCardProps = {
  activeBook: LedgerBook | null;
  isReadOnlyDueToPlanLimit: boolean;
  onBeforeCopyShareCode: () => Promise<void> | void;
};

export function SharedLedgerBookCard({
  activeBook,
  isReadOnlyDueToPlanLimit,
  onBeforeCopyShareCode,
}: SharedLedgerBookCardProps) {
  useAppTheme();
  const [isCopying, setIsCopying] = useState(false);
  const copyInProgress = useRef(false);
  const mounted = useRef(true);
  const currentBook = useRef(activeBook);
  currentBook.current = activeBook;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const shareCode = activeBook?.shareCode ?? null;

  const handleCopyShareCode = async () => {
    if (!shareCode || isReadOnlyDueToPlanLimit || copyInProgress.current) {
      return;
    }

    copyInProgress.current = true;
    setIsCopying(true);
    const bookId = activeBook?.id;
    try {
      await copyLedgerShareCode(
        shareCode,
        onBeforeCopyShareCode,
        () =>
          mounted.current &&
          currentBook.current?.id === bookId &&
          currentBook.current?.shareCode === shareCode,
      );
    } finally {
      copyInProgress.current = false;
      if (mounted.current) setIsCopying(false);
    }
  };

  if (!shareCode) return null;
  const styles = getSettingsGroupStyles();
  return (
    <View {...tutorialTargets.copy} style={styles.section}>
      <SettingsIconButton
        icon="copy"
        label={ShareLedgerMessages.copyCodeAction}
        onPress={handleCopyShareCode}
        disabled={isReadOnlyDueToPlanLimit || isCopying}
        loading={isCopying}
      />
      <Text {...AppTextBreakProps} style={styles.caption}>
        {AppMessages.accountShareCodeHint}
      </Text>
    </View>
  );
}
