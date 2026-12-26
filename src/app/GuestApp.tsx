import { getAppNavigationTheme } from "../lib/navigationTheme";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "../components/ActionButton";
import { AppNativeHeaderTitle } from "../components/AppNativeHeaderTitle";
import { PrimaryHeaderActions } from "../components/PrimaryHeaderActions";
import { ScreenTutorial } from "../components/tutorial/ScreenTutorial";
import { CalendarSummaryModes } from "../constants/calendarSummary";
import { CalendarHeatmapModes } from "../constants/calendarHeatmap";
import { getAppColors } from "../constants/colors";
import { GuestCopy } from "../constants/guest";
import { AppLayout } from "../constants/layout";
import { getFormLabelTextStyle, ResponsivePageContentStyle } from "../constants/uiStyles";
import { ExpenseTextColorProvider } from "../contexts/ExpenseTextColorContext";
import { useGuestHomeState } from "../hooks/useGuestHomeState";
import { getAppScreenLabel } from "../lib/appScreenLabels";
import { HomeScreen } from "../screens/HomeScreen";
import { layoutAppScreen } from "../components/AdaptivePage";
import { homeSheetOptions } from "./homeSheetOptions";
import { primaryHeaderOptions } from "./primaryHeaderOptions";
import type { HomeSheetScreen } from "./signedInNavigation";

const Stack = createNativeStackNavigator<Record<"calendar" | HomeSheetScreen, undefined>>();
const ignore = () => {};
const ignoreAsync = async () => true;

type Props = {
  launchNotice: React.ReactElement | null;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onLogin: () => void;
  onRegister: () => void;
};

export function GuestApp(props: Props) {
  const styles = getStyles();
  useAppTheme();
  const [footerHeight, setFooterHeight] = useState(0);
  const state = useGuestHomeState(props.selectedDate, props.onSelectDate);
  const actions = <PrimaryHeaderActions onSearch={props.onLogin} onMenu={props.onLogin} />;
  return (
    <ExpenseTextColorProvider>
      <NavigationContainer theme={getAppNavigationTheme()}>
        <Stack.Navigator
          initialRouteName="calendar"
          screenLayout={layoutAppScreen}
          screenOptions={{
            headerTitleAlign: "center",
            headerShadowVisible: false,
            headerStyle: { backgroundColor: getAppColors().screenBackground },
            contentStyle: { backgroundColor: getAppColors().screenBackground },
          }}
        >
          <Stack.Screen
            name="calendar"
            options={{ ...primaryHeaderOptions(actions), headerTitle: "" }}
          >
            {({ navigation }) => (
              <>
                <HomeScreen
                  setHeaderOptions={navigation.setOptions}
                  onFooterHeightChange={setFooterHeight}
                  onOpenSheet={(screen) => navigation.navigate(screen)}
                  state={state}
                  calendarSummaryMode={CalendarSummaryModes.monthly}
                  calendarHeatmapMode={CalendarHeatmapModes.off}
                  showsBannerAd={false}
                  onSelectCalendarDate={props.onSelectDate}
                  onDeleteSelectedEntry={ignoreAsync}
                  onDuplicateEntry={ignore}
                  onEditSelectedEntry={ignore}
                  onPrepayInstallmentEntry={ignoreAsync}
                  entryAppend={{
                    selectedDate: props.selectedDate,
                    disabled: false,
                    hintLabel: GuestCopy.entryHint,
                    onAdd: props.onRegister,
                  }}
                />
                {props.launchNotice ?? (
                  <ScreenTutorial screen="calendar" guest footerHeight={footerHeight} />
                )}
              </>
            )}
          </Stack.Screen>
          {(["charts", "assets"] as const).map((screen) => (
            <Stack.Screen
              key={screen}
              name={screen}
              options={({ navigation }) => ({
                ...homeSheetOptions(screen, navigation.goBack),
                headerTitle: () => <AppNativeHeaderTitle title={getAppScreenLabel(screen)} />,
              })}
            >
              {() => (
                <View style={styles.prompt}>
                  <Text style={styles.message}>{GuestCopy.accountHint}</Text>
                  <ActionButton
                    label={GuestCopy.login}
                    size="large"
                    variant="primary"
                    onPress={props.onLogin}
                  />
                </View>
              )}
            </Stack.Screen>
          ))}
        </Stack.Navigator>
      </NavigationContainer>
    </ExpenseTextColorProvider>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    prompt: {
      ...ResponsivePageContentStyle,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: AppLayout.screenPadding,
      gap: AppLayout.cardGap,
    },
    message: { ...getFormLabelTextStyle(), textAlign: "center" },
  }),
);
