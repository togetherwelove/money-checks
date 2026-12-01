import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useEffect } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { AppBottomNavigation } from "../components/AppBottomNavigation";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { NativeBottomNavigationTabs as destinations } from "../constants/nativeBottomNavigation";
import { PrimaryTabRoutes, type SignedInTabParamList } from "./signedInNavigation";
import { SignedInStackNavigator } from "./SignedInStackNavigator";
import type { SignedInTabNavigatorProps } from "./SignedInTabNavigator.types";

const Tab = createBottomTabNavigator<SignedInTabParamList>();

export function SignedInTabNavigator(props: SignedInTabNavigatorProps) {
  const { width } = useWindowDimensions();
  const sidebar = Platform.OS === "web" && width >= ResponsiveLayout.webSidebarMinWidth;
  const { onFooterHeightChange } = props;
  useEffect(() => {
    if (sidebar) onFooterHeightChange(0);
  }, [sidebar, onFooterHeightChange]);

  return (
    <Tab.Navigator
      initialRouteName={PrimaryTabRoutes.calendar}
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        lazy: false,
        tabBarPosition: sidebar ? "left" : "bottom",
      }}
      tabBar={({ state, navigation }) => (
        <AppBottomNavigation
          activeScreen={
            destinations.find(
              (tab) => PrimaryTabRoutes[tab.screen] === state.routes[state.index].name,
            )?.screen ?? "calendar"
          }
          disabled={props.disabled}
          badges={props.badges}
          sidebar={sidebar}
          onLayout={
            sidebar ? undefined : (event) => onFooterHeightChange(event.nativeEvent.layout.height)
          }
          onSelect={(screen) => {
            const route = state.routes.find((route) => route.name === PrimaryTabRoutes[screen]);
            if (!route) return;
            const focused = route.key === state.routes[state.index].key;
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
              data: { behavior: { scrollToTop: false, popToTop: focused } },
            });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          }}
        />
      )}
    >
      {destinations.map((tab) => (
        <Tab.Screen key={tab.screen} name={PrimaryTabRoutes[tab.screen]}>
          {() =>
            "renderGuestScreen" in props ? (
              props.renderGuestScreen(tab.screen)
            ) : (
              <SignedInStackNavigator {...props} initialScreen={tab.screen} />
            )
          }
        </Tab.Screen>
      ))}
    </Tab.Navigator>
  );
}
