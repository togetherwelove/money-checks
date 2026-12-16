import { createThemeValue } from "../lib/appTheme";
import {
  background,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
  listSectionSpacing,
  listStyle,
  scrollContentBackground,
} from "@expo/ui/swift-ui/modifiers";
import { getAppColors } from "./colors";
import { SettingsGroupDesign } from "./settingsGroupStyles";
import { MenuDesign } from "./menuDesign";

export const getNativeSettingsStyles = createThemeValue(() => ({
  menuGroup: [
    listRowSeparator("hidden"),
    listRowBackground(getAppColors().screenBackground),
    listRowInsets({
      top: SettingsGroupDesign.pageTopPadding,
      bottom: SettingsGroupDesign.sectionGap - SettingsGroupDesign.pageTopPadding,
      leading: MenuDesign.horizontalPadding,
      trailing: MenuDesign.horizontalPadding,
    }),
  ],
  list: [
    listStyle("plain"),
    scrollContentBackground("hidden"),
    background(getAppColors().screenBackground),
    listSectionSpacing("compact"),
  ],
}));
