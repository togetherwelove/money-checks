import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { IconActionButton } from "../components/IconActionButton";
import { getAppColors } from "../constants/colors";
import { HomeSheetCopy, HomeSheetDetents } from "../constants/homeSheets";
import type { HomeSheetScreen } from "./signedInNavigation";

export function homeSheetOptions(
  screen: HomeSheetScreen,
  onClose: () => void,
): NativeStackNavigationOptions {
  const label = HomeSheetCopy.close[screen];
  return {
    presentation: "formSheet",
    animation: "slide_from_bottom",
    sheetAllowedDetents: HomeSheetDetents[screen],
    sheetInitialDetentIndex: 0,
    sheetGrabberVisible: true,
    sheetExpandsWhenScrolledToEdge: true,
    gestureEnabled: true,
    headerBackVisible: false,
    headerRight: () => <IconActionButton accessibilityLabel={label} icon="x" onPress={onClose} />,
    unstable_headerRightItems: () => [
      {
        type: "button",
        label,
        accessibilityLabel: label,
        tintColor: getAppColors().text,
        icon: { type: "sfSymbol", name: "xmark" },
        onPress: onClose,
      },
    ],
  };
}

export function chartDetailOptions(onBack: () => void): NativeStackNavigationOptions {
  const label = HomeSheetCopy.backToChart;
  return {
    headerLeft: () => (
      <IconActionButton accessibilityLabel={label} icon="chevron-left" onPress={onBack} />
    ),
    unstable_headerLeftItems: () => [
      {
        type: "button",
        label,
        accessibilityLabel: label,
        tintColor: getAppColors().text,
        icon: { type: "sfSymbol", name: "chevron.left" },
        onPress: onBack,
      },
    ],
  };
}
