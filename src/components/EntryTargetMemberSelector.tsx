import { useAppTheme } from "../hooks/useAppTheme";
import { Feather } from "./AppIcons";
import { MenuView, type MenuAction } from "./AppMenu";
import { useMemo } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";

import { AppSettingsUi } from "../constants/appSettings";
import { getAppColors } from "../constants/colors";
import { EntryRegistrationCopy } from "../constants/entryRegistration";
import { CompactTextProps } from "../constants/textLayout";
import {
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
  EntryDetailMenuStyle,
  EntryDetailRowStyle,
  EntryDetailValueActionStyle,
} from "../constants/entryDetailStyles";
import type { LedgerBookMember } from "../types/ledgerBookMember";

type EntryTargetMemberSelectorProps = {
  members: LedgerBookMember[];
  onSelectMember: (member: LedgerBookMember) => void;
  selectedMemberId: string;
};

export function EntryTargetMemberSelector({
  members,
  onSelectMember,
  selectedMemberId,
}: EntryTargetMemberSelectorProps) {
  useAppTheme();
  const actions = useMemo<MenuAction[]>(
    () =>
      members.map((member) => ({
        id: member.userId,
        title: member.displayName,
        state: member.userId === selectedMemberId ? "on" : "off",
      })),
    [members, selectedMemberId],
  );
  const selectedMember = members.find((member) => member.userId === selectedMemberId);
  if (members.length === 0) {
    return null;
  }

  return (
    <View style={EntryDetailRowStyle}>
      <Text {...CompactTextProps} numberOfLines={1} style={getEntryDetailLabelStyle()}>
        {EntryRegistrationCopy.targetMemberLabel}
      </Text>
      <MenuView
        style={EntryDetailMenuStyle}
        actions={actions}
        title={EntryRegistrationCopy.targetMemberLabel}
        onOpenMenu={() => Keyboard.dismiss()}
        onPressAction={({ nativeEvent }) => {
          const member = members.find((item) => item.userId === nativeEvent.event);
          if (member) onSelectMember(member);
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={EntryRegistrationCopy.targetMemberLabel}
          accessibilityValue={{
            text: selectedMember?.displayName ?? EntryRegistrationCopy.targetMemberPlaceholder,
          }}
          style={EntryDetailValueActionStyle}
        >
          <Text {...CompactTextProps} numberOfLines={1} style={getEntryDetailValueStyle()}>
            {selectedMember?.displayName ?? EntryRegistrationCopy.targetMemberPlaceholder}
          </Text>
          <Feather
            name="chevron-down"
            color={getAppColors().mutedText}
            size={AppSettingsUi.selectionChevronIconSize}
          />
        </Pressable>
      </MenuView>
    </View>
  );
}
