import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "../components/ActionButton";
import { ChatGptConnectionStatus } from "../components/accountScreen/ChatGptConnectionStatus";
import { ChatGptSection } from "../components/accountScreen/ChatGptSection";
import { TextLinkButton } from "../components/TextLinkButton";
import { ChatGptExamples } from "../components/accountScreen/ChatGptExamples";
import { SettingsActionRow } from "../components/appSettings/SettingsActionRow";
import { SettingsRow } from "../components/appSettings/SettingsRow";
import {
  ChatGptCopy as Copy,
  ChatGptOptionStyle,
  ChatGptPlugin,
} from "../constants/chatGptConnection";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { AppTextBreakProps, ReadingTextProps } from "../constants/textLayout";
import { useAppTheme } from "../hooks/useAppTheme";
import { useAppGuides } from "../contexts/AppGuides";
import type { ChatGptConnection } from "../lib/chatGptConnection";
import { openExternalLink } from "../lib/openExternalLink";

type Props = {
  connection: ChatGptConnection;
  onRefresh: () => void;
  onOpenPlus: () => void;
};

function openPlugin() {
  return openExternalLink(ChatGptPlugin.url);
}

function primaryAction({ connection: { status }, onRefresh, onOpenPlus }: Props) {
  if (status === "free") return { label: Copy.openPlus, onPress: onOpenPlus };
  if (status === "error") return { label: Copy.retry, onPress: onRefresh };
  return { label: status === "connected" ? Copy.open : Copy.connect, onPress: openPlugin };
}

export function ChatGptConnectionScreen(props: Props) {
  useAppTheme();
  const group = getSettingsGroupStyles();
  const { connection, onRefresh } = props;
  const { status } = connection;
  const connected = status === "connected";
  const [showHelp, setShowHelp] = useState(false);
  const { chat } = useAppGuides();

  return (
    <ScrollView
      style={group.screen}
      nestedScrollEnabled
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[group.page, styles.page]}
    >
      <ChatGptConnectionStatus connection={connection} onRefresh={onRefresh} />
      {status === "checking" ? null : (
        <>
          {!connected && status !== "error" ? (
            <ChatGptSection
              title={chat.steps.length ? chat.guideTitle : undefined}
              description={Copy.sharedBookNotice}
            >
              {chat.steps.map((step, index) => (
                <SettingsRow
                  key={step}
                  rowStyle={ChatGptOptionStyle}
                  leading={<Text style={[group.label, group.selectedLabel]}>{index + 1}</Text>}
                  label={step}
                  labelProps={ReadingTextProps}
                />
              ))}
            </ChatGptSection>
          ) : null}
          <ActionButton {...primaryAction(props)} shape="capsule" size="large" variant="primary" />
          {status === "error" ? (
            <TextLinkButton
              accessibilityRole="link"
              align="center"
              label={Copy.open}
              onPress={openPlugin}
            />
          ) : null}
          {connected ? <ChatGptExamples canWrite={connection.canWrite} /> : null}
          {chat.help ? (
            <ChatGptSection>
              <SettingsActionRow
                label={chat.help.title ?? Copy.help}
                rowStyle={ChatGptOptionStyle}
                accessibilityState={{ expanded: showHelp }}
                trailingIcon={showHelp ? "chevron-up" : "chevron-down"}
                onPress={() => setShowHelp(!showHelp)}
              />
              {showHelp ? (
                <View style={group.body}>
                  <Text {...AppTextBreakProps} {...ReadingTextProps} style={group.description}>
                    {chat.help.body}
                  </Text>
                </View>
              ) : null}
            </ChatGptSection>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { maxWidth: ResponsiveLayout.formMaxWidth, gap: SettingsGroupDesign.verticalPadding },
});
