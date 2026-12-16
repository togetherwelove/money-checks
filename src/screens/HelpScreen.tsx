import type { ReactNode } from "react";
import { SettingsActionRow } from "../components/appSettings/SettingsActionRow";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { HelpCopy, HelpLinkItems } from "../constants/help";
import { openExternalLink } from "../lib/openExternalLink";

type HelpScreenProps = {
  screenTitle: ReactNode;
  onOpenFaq: () => void;
};

export function HelpScreen({ screenTitle, onOpenFaq }: HelpScreenProps) {
  return (
    <SettingsPage screenTitle={screenTitle}>
      <SettingsGroup description={HelpCopy.faqLinkDescription}>
        <SettingsActionRow label={HelpCopy.faqTitle} onPress={onOpenFaq} />
      </SettingsGroup>
      {HelpLinkItems.map((item) => (
        <SettingsGroup key={item.url} description={item.description}>
          <SettingsActionRow
            label={item.label}
            accessibilityRole="link"
            onPress={() => void openExternalLink(item.url)}
            trailingIcon="external-link"
          />
        </SettingsGroup>
      ))}
    </SettingsPage>
  );
}
