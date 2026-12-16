import type { ReactNode } from "react";
import { HelpFaqSection } from "../components/HelpFaqSection";
import { SettingsPage } from "../components/appSettings/SettingsPage";

export function HelpFaqScreen({ screenTitle }: { screenTitle: ReactNode }) {
  return (
    <SettingsPage screenTitle={screenTitle}>
      <HelpFaqSection />
    </SettingsPage>
  );
}
