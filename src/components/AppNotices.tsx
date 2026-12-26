import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { type Campaign, NoticeCopy } from "../constants/appPromotions";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { AppTextBreakProps, ReadingTextProps } from "../constants/textLayout";
import { usePromotionCopy } from "../contexts/AppPromotions";
import { useAppTheme } from "../hooks/useAppTheme";
import { openExternalLink } from "../lib/openExternalLink";
import { updateUrl } from "../lib/operations/runtime";
import { IconActionButton } from "./IconActionButton";
import { TextLinkButton } from "./TextLinkButton";

function Notice({ item }: { item: Campaign }) {
  const [dismissed, setDismissed] = useState(false);
  useAppTheme();
  const group = getSettingsGroupStyles();
  const store = item.placement === "update_prompt" ? updateUrl : null;
  if (dismissed || (item.placement === "update_prompt" && !store)) return null;
  return (
    <View onLayout={item.onShown} style={[group.card, group.body, styles.notice]}>
      <View style={styles.row}>
        <Text
          {...AppTextBreakProps}
          accessibilityRole="header"
          style={[group.label, group.selectedLabel, styles.title]}
        >
          {item.title}
        </Text>
        <IconActionButton
          icon="x"
          accessibilityLabel={NoticeCopy.dismiss}
          onPress={() => setDismissed(true)}
        />
      </View>
      <Text {...AppTextBreakProps} {...ReadingTextProps} style={group.description}>
        {item.description}
      </Text>
      {store ? (
        <TextLinkButton
          accessibilityRole="link"
          label={NoticeCopy.update}
          onPress={() => void openExternalLink(store, NoticeCopy.failed)}
        />
      ) : null}
    </View>
  );
}

export function AppNotices() {
  const campaigns = usePromotionCopy();
  const service = campaigns?.service_notice;
  const update = campaigns?.update_prompt;
  if (!service && !update) return null;
  return (
    <>
      {service ? (
        <Notice key={`${service.placement}.${service.campaignId}`} item={service} />
      ) : null}
      {update ? <Notice key={`${update.placement}.${update.campaignId}`} item={update} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  notice: { marginTop: SettingsGroupDesign.contentGap, alignSelf: "stretch" },
  row: { flexDirection: "row", alignItems: "center", gap: SettingsGroupDesign.contentGap },
  title: { flex: 1 },
});
