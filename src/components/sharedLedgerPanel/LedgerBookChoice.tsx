import { formatLedgerBookTitle } from "../../lib/ledgerShareCode";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { LedgerBookManagementCopy as Copy } from "../../constants/ledgerBookManagement";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { NotificationBadgeCopy } from "../../constants/notificationBadges";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { AccessibleLedgerBook } from "../../types/ledgerBook";
import { getSharedLedgerPanelStyles } from "./sharedLedgerPanelStyles";

type Props = {
  book: AccessibleLedgerBook;
  current?: boolean;
  currentUserId: string;
  nameControl?: ReactNode;
  readOnly: boolean;
  unread: boolean;
  onSelect: (bookId: string) => void;
};

export function LedgerBookChoice({
  book,
  current = false,
  currentUserId,
  nameControl,
  readOnly,
  unread,
  onSelect,
}: Props) {
  useAppTheme();
  const styles = getSharedLedgerPanelStyles();
  const group = getSettingsGroupStyles();
  const title = formatLedgerBookTitle(book.name, book.shareCode);
  const role = book.ownerId === currentUserId ? Copy.ownerBadge : Copy.sharedBadge;
  const content = (
    <>
      {unread ? (
        <View
          accessible
          accessibilityLabel={NotificationBadgeCopy.unreadBookAccessibilityLabel}
          style={group.notificationDot}
        />
      ) : null}
      <View style={styles.ledgerBookItemContent}>
        {nameControl ?? (
          <Text numberOfLines={1} style={styles.ledgerBookItemName}>
            {title}
          </Text>
        )}
      </View>
      {readOnly ? <Text style={styles.ledgerBookItemMeta}>{Copy.readOnlyBadge}</Text> : null}
      <Text style={styles.ledgerBookItemMeta}>{role}</Text>
    </>
  );
  return current ? (
    <View style={styles.currentBookCapsule}>{content}</View>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${Copy.switchActionAccessibilityLabel}: ${title}`}
      accessibilityValue={{
        text: [
          role,
          readOnly && Copy.readOnlyBadge,
          unread && NotificationBadgeCopy.unreadBookAccessibilityLabel,
        ]
          .filter(Boolean)
          .join(", "),
      }}
      onPress={() => onSelect(book.id)}
      style={({ pressed }) => [styles.otherBookRow, pressed && group.pressed]}
    >
      {content}
    </Pressable>
  );
}
