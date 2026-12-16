import { StyleSheet } from "react-native";
import { AppFontSize, AppLineHeight } from "./typography";
import { SettingsGroupDesign } from "./settingsGroupStyles";

export const LedgerBookMembersUi = {
  unknownMemberLimit: "—",
  avatarSize: 36,
  avatarFontSize: AppFontSize.label,
  maxVisibleMembers: 5,
  rowHeight: SettingsGroupDesign.rowMinHeight,
  badgeLineHeight: AppLineHeight.caption,
  memberIdentityGap: 6,
  roleBadgeHorizontalPadding: 7,
  roleBadgeVerticalPadding: 2,
  selfBadgeHorizontalPadding: 6,
  selfBadgeVerticalPadding: 1,
  actionButtonBorderRadius: 8,
  actionButtonSize: 28,
  actionIconSize: 15,
  actionHitSlop: 6,
  disabledActionButtonOpacity: 0.45,
} as const;

export const LedgerBookMembersLayout = {
  listMaxHeight:
    LedgerBookMembersUi.maxVisibleMembers * LedgerBookMembersUi.rowHeight +
    (LedgerBookMembersUi.maxVisibleMembers - 1) * StyleSheet.hairlineWidth,
} as const;
