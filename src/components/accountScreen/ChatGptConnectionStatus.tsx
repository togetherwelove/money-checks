import { ActivityIndicator, Text, View } from "react-native";
import {
  ChatGptCopy as Copy,
  ChatGptOptionStyle,
  ChatGptPlugin,
} from "../../constants/chatGptConnection";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useAppGuides } from "../../contexts/AppGuides";
import type { ChatGptConnection } from "../../lib/chatGptConnection";
import { openExternalLink } from "../../lib/openExternalLink";
import { Feather } from "../AppIcons";
import { IconActionButton } from "../IconActionButton";
import { SettingsValueRow } from "../appSettings/SettingsValueRow";
import { ChatGptSection } from "./ChatGptSection";

type Props = {
  connection: ChatGptConnection;
  onRefresh: () => void;
};

function detailAccess(assets: boolean, members: boolean) {
  if (assets && members) return Copy.detailAccess.all;
  if (assets) return Copy.detailAccess.assets;
  return members ? Copy.detailAccess.members : Copy.detailAccess.none;
}

export function ChatGptConnectionStatus({ connection, onRefresh }: Props) {
  useAppTheme();
  const { status } = connection;
  const connected = status === "connected";
  const { chat } = useAppGuides();
  const group = getSettingsGroupStyles();
  const colors = getAppColors();
  return (
    <ChatGptSection description={connected ? chat.verify : chat.descriptions.get(status)}>
      <View style={[group.inlineRow, group.valueRow, group.listInset]}>
        <View style={group.labelRow}>
          <Text style={[group.label, group.selectedLabel]}>{Copy.app}</Text>
          <Feather name="link" size={SettingsGroupDesign.chevronSize} color={colors.mutedText} />
          <Text style={group.label}>{Copy.service}</Text>
        </View>
        <View style={[group.labelRow, group.valueAction]}>
          <Text
            accessibilityLiveRegion="polite"
            style={[group.value, connected && group.selectedLabel]}
          >
            {Copy.status[status]}
          </Text>
          {status === "checking" ? (
            <ActivityIndicator color={colors.primary} />
          ) : status !== "free" && status !== "error" ? (
            <IconActionButton
              icon="refresh-cw"
              accessibilityLabel={Copy.refresh}
              onPress={onRefresh}
            />
          ) : null}
        </View>
      </View>
      {connected ? (
        <SettingsValueRow
          label={Copy.book}
          rowStyle={ChatGptOptionStyle}
          value={connection.bookName}
        />
      ) : null}
      {connected ? (
        <SettingsValueRow
          label={Copy.permissions}
          rowStyle={ChatGptOptionStyle}
          value={[Copy.read, connection.canWrite && Copy.write, connection.canManage && Copy.manage]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : null}
      {connected ? (
        <SettingsValueRow
          label={Copy.details}
          rowStyle={ChatGptOptionStyle}
          value={detailAccess(connection.canUseAssets, connection.canUseMembers)}
          indicator="right"
          accessibilityLabel={Copy.manageDetails}
          onPress={() => void openExternalLink(ChatGptPlugin.manageUrl)}
        />
      ) : null}
    </ChatGptSection>
  );
}
