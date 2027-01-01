import { Keyboard } from "react-native";
import { AppVersionFooter } from "../components/AppVersionFooter";
import { MenuLegalLinks } from "../components/appSettings/MenuLegalLinks";
import { MenuSubscriptionCard } from "../components/appSettings/MenuSubscriptionCard";
import { SettingsMenuLinks } from "../components/appSettings/SettingsMenuLinks";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { AllMenuSubscriptionItem, type AppMenuItem, type AppMenuSection } from "../lib/menuItems";

export type AllMenuScreenProps = {
  menuSections: AppMenuSection[];
  isPlusActive: boolean;
  onSelectMenuItem: (item: AppMenuItem) => void;
};

export function AllMenuScreen({
  menuSections,
  isPlusActive,
  onSelectMenuItem,
}: AllMenuScreenProps) {
  function selectMenuItem(item: AppMenuItem) {
    if (item.disabled) return;
    Keyboard.dismiss();
    onSelectMenuItem(item);
  }

  return (
    <SettingsPage
      footer={
        <>
          <AppVersionFooter />
          <MenuLegalLinks />
        </>
      }
    >
      <MenuSubscriptionCard
        isPlusActive={isPlusActive}
        onPress={() => selectMenuItem(AllMenuSubscriptionItem)}
      />
      <SettingsMenuLinks sections={menuSections} onSelect={selectMenuItem} />
    </SettingsPage>
  );
}
