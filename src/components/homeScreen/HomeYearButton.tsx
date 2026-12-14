import { FilledTonalButton, Host, Icon, Text } from "@expo/ui/jetpack-compose";
import {
  defaultMinSize,
  height,
  semantics,
  wrapContentHeight,
} from "@expo/ui/jetpack-compose/modifiers";
import { useWindowDimensions } from "react-native";
import { getAppColors } from "../../constants/colors";
import { HomeScreenCopy, HomeScreenUi } from "../../constants/home";
import { AppScreenTitleUi } from "../../constants/layout";
import { useAppTheme } from "../../hooks/useAppTheme";

const chevronLeft = require("../../../assets/native-icons/chevron-left.xml");
const buttonFrame = [
  defaultMinSize({ minHeight: HomeScreenUi.androidYearButtonTouchHeight }),
  wrapContentHeight(),
];

export type HomeYearButtonProps = { year: string; onPress: () => void };

export function HomeYearButton({ year, onPress }: HomeYearButtonProps) {
  const colorScheme = useAppTheme();
  const colors = getAppColors();
  const { fontScale } = useWindowDimensions();
  return (
    <Host matchContents colorScheme={colorScheme} style={HomeScreenUi.yearButtonFrame}>
      <FilledTonalButton
        onClick={onPress}
        contentPadding={HomeScreenUi.yearButtonPadding}
        colors={{ containerColor: colors.surfaceStrong, contentColor: colors.text }}
        modifiers={[
          ...buttonFrame,
          height(HomeScreenUi.androidYearButtonHeight(fontScale)),
          semantics({ contentDescription: HomeScreenCopy.openYearCalendar(year) }),
        ]}
      >
        <Icon source={chevronLeft} size={AppScreenTitleUi.selectorIconSize} />
        <Text maxLines={1} style={HomeScreenUi.yearButtonLabel}>
          {year}
        </Text>
      </FilledTonalButton>
    </Host>
  );
}
