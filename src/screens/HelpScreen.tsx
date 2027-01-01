import type { ReactNode } from "react";
import { SettingsActionRow } from "../components/appSettings/SettingsActionRow";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { HelpCopy, HelpLinkItems } from "../constants/help";
import { getAppScreenLabel } from "../lib/appScreenLabels";
import { openExternalLink } from "../lib/openExternalLink";

type HelpScreenProps = {
  screenTitle: ReactNode;
  onOpenFaq: () => void;
  onOpenSupport: () => void;
};

export function HelpScreen({ screenTitle, onOpenFaq, onOpenSupport }: HelpScreenProps) {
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
      <SettingsGroup>
        <SettingsActionRow label={getAppScreenLabel("support")} onPress={onOpenSupport} />
      </SettingsGroup>
    </SettingsPage>
  );
}
