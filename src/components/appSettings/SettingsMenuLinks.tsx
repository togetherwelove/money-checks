import { CompactTextProps } from "../../constants/textLayout";
import {
  type AppMenuItem,
  type AppMenuSection,
  getAppMenuItemId,
  groupAppMenuItems,
} from "../../lib/menuItems";
import { menuTutorialRef } from "../../lib/tutorialTargets";
import { SettingsActionRow } from "./SettingsActionRow";
import { SettingsGroup } from "./SettingsGroup";

export type SettingsMenuLinksProps = {
  sections: AppMenuSection[];
  onSelect: (item: AppMenuItem) => void;
};

export function SettingsMenuLinks({ sections, onSelect }: SettingsMenuLinksProps) {
  return sections.flatMap((section) =>
    groupAppMenuItems(section.items, section.keepTogether).map((group) => (
      <SettingsGroup key={group.key} description={group.description}>
        {group.items.map((item) => {
          const id = getAppMenuItemId(item);
          return (
            <SettingsActionRow
              key={id}
              ref={menuTutorialRef(id)}
              label={item.label}
              labelProps={CompactTextProps}
              leadingIcon={item.icon}
              trailingIcon={"targetScreen" in item ? "chevron-right" : null}
              disabled={item.disabled}
              hasBadge={item.hasBadge}
              onPress={() => {
                if (!item.disabled) onSelect(item);
              }}
            />
          );
        })}
      </SettingsGroup>
    )),
  );
}
