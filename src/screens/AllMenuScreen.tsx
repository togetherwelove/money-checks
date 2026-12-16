import { AppVersionFooter } from "../components/AppVersionFooter";
import { MenuLegalLinks } from "../components/appSettings/MenuLegalLinks";
import { MenuSubscriptionCard } from "../components/appSettings/MenuSubscriptionCard";
import { SettingsCategoryOrderModal } from "../components/appSettings/SettingsCategoryOrderModal";
import { SettingsMenuLinks } from "../components/appSettings/SettingsMenuLinks";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { useAllMenuActions, type AllMenuActionsOptions } from "../hooks/useAllMenuActions";
import { AllMenuSubscriptionItem, type AppMenuSection } from "../lib/menuItems";

export type AllMenuScreenProps = AllMenuActionsOptions & {
  menuSections: AppMenuSection[];
  isPlusActive: boolean;
};

export function AllMenuScreen(props: AllMenuScreenProps) {
  const actions = useAllMenuActions(props);
  return (
    <>
      <SettingsPage
        footer={
          <>
            <AppVersionFooter />
            <MenuLegalLinks />
          </>
        }
      >
        <MenuSubscriptionCard
          isPlusActive={props.isPlusActive}
          onPress={() => actions.selectMenuItem(AllMenuSubscriptionItem)}
        />
        <SettingsMenuLinks sections={props.menuSections} onSelect={actions.selectMenuItem} />
      </SettingsPage>
      {actions.categoryBookId ? (
        <SettingsCategoryOrderModal
          key={actions.categoryBookId}
          bookId={actions.categoryBookId}
          onClose={actions.closeCategories}
        />
      ) : null}
    </>
  );
}
