import { Button, Host, Label } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  background,
  buttonStyle,
  contentShape,
  dynamicTypeSize,
  foregroundStyle,
  frame,
  glassEffect,
  labelStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { useWindowDimensions } from "react-native";
import { getAppColors } from "../../constants/colors";
import { HomeScreenCopy, HomeScreenUi } from "../../constants/home";
import { AppLayout } from "../../constants/layout";
import { SystemIcons } from "../../constants/systemIcons";
import { OneLineTextFitProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type { HomeYearButtonProps } from "./HomeYearButton";

const yearLabelStyle = [
  labelStyle("titleAndIcon"),
  dynamicTypeSize({ max: "xxxLarge" }),
  monospacedDigit(),
  lineLimit(1),
  minimumScaleFactor(OneLineTextFitProps.minimumFontScale),
  padding({ horizontal: AppLayout.cardContentPadding }),
];
const yearHitArea = contentShape(shapes.rectangle());

const getYearButtonStyle = createThemeValue(() => [
  buttonStyle("plain"),
  foregroundStyle(getAppColors().text),
  isLiquidGlassAvailable()
    ? glassEffect({ glass: { variant: "regular", interactive: true }, shape: "capsule" })
    : background(getAppColors().surfaceStrong, shapes.capsule()),
]);

export function HomeYearButton({ year, onPress }: HomeYearButtonProps) {
  const colorScheme = useAppTheme();
  const { fontScale } = useWindowDimensions();
  // Reserve the full capsule in the navigation bar before SwiftUI measures its label.
  const size = HomeScreenUi.iosYearButtonFrame(fontScale);
  return (
    <Host alignment="center" colorScheme={colorScheme} style={size}>
      <Button
        onPress={onPress}
        modifiers={[
          ...getYearButtonStyle(),
          accessibilityLabel(HomeScreenCopy.openYearCalendar(year)),
        ]}
      >
        <Label
          title={year}
          systemImage={SystemIcons["chevron-left"]}
          modifiers={[...yearLabelStyle, frame(size), yearHitArea]}
        />
      </Button>
    </Host>
  );
}
