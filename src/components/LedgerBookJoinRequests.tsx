import { AppFontSize } from "../constants/typography";
import { SettingsGroup } from "./appSettings/SettingsGroup";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { StyleSheet, Text, View } from "react-native";

import { getAppColors } from "../constants/colors";
import { AppMessages } from "../constants/messages";
import { SharedLedgerJoinPreviewCopy } from "../constants/sharedLedgerJoinPreview";
import { SharedLedgerJoinRequestUi, SharedLedgerPanelUi } from "../constants/sharedLedgerPanel";
import type {
  LedgerBookJoinApprovalAttempt,
  LedgerBookJoinApprovalStatus,
  LedgerBookJoinRequest,
} from "../types/ledgerBookJoinRequest";
import { formatRelativeTime } from "../utils/relativeTime";
import { ActionButton } from "./ActionButton";

type LedgerBookJoinRequestsProps = {
  disabled?: boolean;
  onApproveRequest: (requestId: string) => Promise<LedgerBookJoinApprovalAttempt>;
  onRejectRequest: (requestId: string) => Promise<boolean>;
  requests: LedgerBookJoinRequest[];
};

export function LedgerBookJoinRequests({
  disabled = false,
  onApproveRequest,
  onRejectRequest,
  requests,
}: LedgerBookJoinRequestsProps) {
  const styles = getStyles();
  useAppTheme();
  if (!requests.length) {
    return null;
  }

  return (
    <SettingsGroup title={AppMessages.accountJoinRequestsTitle}>
      {requests.map((request) => (
        <View key={request.id} style={styles.requestCard}>
          <View style={styles.requestHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getRequesterInitial(request.requesterDisplayName)}
              </Text>
            </View>
            <View style={styles.requestMeta}>
              <Text numberOfLines={1} style={styles.name}>
                {request.requesterDisplayName}
              </Text>
              <Text style={styles.requestedAt}>{formatRelativeTime(request.requestedAt)}</Text>
            </View>
          </View>
          <View style={styles.cardFooter}>
            <View style={styles.actions}>
              <ActionButton
                disabled={disabled}
                label={AppMessages.accountJoinRejectAction}
                onPress={() => onRejectRequest(request.id)}
                size="inline"
                variant="secondary"
              />
              {canApproveJoinRequest(request.approvalStatus) ? (
                <ActionButton
                  disabled={disabled}
                  label={AppMessages.accountJoinApproveAction}
                  onPress={() => onApproveRequest(request.id)}
                  size="inline"
                  variant="primary"
                />
              ) : null}
            </View>
            <JoinRequestStatusText approvalStatus={request.approvalStatus} />
          </View>
        </View>
      ))}
    </SettingsGroup>
  );
}

function JoinRequestStatusText({
  approvalStatus,
}: {
  approvalStatus: LedgerBookJoinApprovalStatus;
}) {
  const styles = getStyles();
  useAppTheme();
  const message = resolveApprovalStatusMessage(approvalStatus);
  if (!message) {
    return null;
  }

  const isWarning = approvalStatus === "can_approve_with_personal_book_discard";
  return (
    <Text style={[styles.status, isWarning ? styles.warningStatusText : styles.blockedStatusText]}>
      {message}
    </Text>
  );
}

function canApproveJoinRequest(approvalStatus: LedgerBookJoinApprovalStatus): boolean {
  return (
    approvalStatus === "can_approve" || approvalStatus === "can_approve_with_personal_book_discard"
  );
}

function resolveApprovalStatusMessage(approvalStatus: LedgerBookJoinApprovalStatus): string | null {
  if (approvalStatus === "can_approve") {
    return null;
  }

  if (approvalStatus === "can_approve_with_personal_book_discard") {
    return SharedLedgerJoinPreviewCopy.approvalDiscardReady;
  }

  if (approvalStatus === "blocked_shared_owner_free") {
    return SharedLedgerJoinPreviewCopy.ownerBlocked;
  }

  if (approvalStatus === "blocked_shared_editor_free") {
    return SharedLedgerJoinPreviewCopy.editorBlocked;
  }

  if (approvalStatus === "blocked_target_member_limit") {
    return SharedLedgerJoinPreviewCopy.targetMemberLimit;
  }

  return SharedLedgerJoinPreviewCopy.accessibleLimit;
}

function getRequesterInitial(displayName: string): string {
  return (
    displayName.trim().charAt(0).toUpperCase() || SharedLedgerJoinRequestUi.requesterFallbackInitial
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    requestCard: {
      gap: SharedLedgerPanelUi.joinRequestCardGap,
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
      paddingVertical: SharedLedgerPanelUi.joinRequestCardPaddingVertical,
    },
    cardFooter: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: SharedLedgerPanelUi.joinRequestActionGap,
    },
    requestHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: SharedLedgerPanelUi.joinRequestHeaderGap,
    },
    avatar: {
      width: SharedLedgerPanelUi.joinRequestAvatarSize,
      height: SharedLedgerPanelUi.joinRequestAvatarSize,
      borderRadius: SharedLedgerPanelUi.joinRequestAvatarSize / 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: getAppColors().surfaceStrong,
    },
    avatarText: {
      color: getAppColors().primary,
      fontSize: AppFontSize.caption,
      fontWeight: "800",
    },
    requestMeta: {
      flex: 1,
      minWidth: 0,
      gap: SharedLedgerPanelUi.joinRequestMetaGap,
    },
    name: getSettingsGroupStyles().label,
    requestedAt: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
    },
    status: {
      flexShrink: 1,
      fontSize: AppFontSize.caption,
      fontWeight: "700",
      lineHeight: SharedLedgerPanelUi.joinRequestStatusTextLineHeight,
      textAlign: "left",
    },
    warningStatusText: {
      color: getAppColors().accent,
    },
    blockedStatusText: {
      color: getAppColors().expense,
    },
    actions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: SharedLedgerPanelUi.joinRequestActionGap,
    },
  }),
);
