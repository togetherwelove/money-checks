import { CommonActions, StackActions, type NavigationContainerRef } from "@react-navigation/native";
import type { SignedInStackParamList, SignedInStackScreen } from "./signedInNavigation";

type Navigation = Pick<NavigationContainerRef<SignedInStackParamList>, "getRootState" | "dispatch">;

export function navigateToSingleInstanceStackScreen<Screen extends SignedInStackScreen>(
  navigation: Navigation,
  screen: Screen,
  params?: SignedInStackParamList[Screen],
) {
  const stack = navigation.getRootState();
  if (!stack?.key) return;
  const currentRoute = stack.routes[stack.index];
  if (currentRoute?.name === screen) {
    if (params) {
      navigation.dispatch({
        ...CommonActions.setParams(params),
        source: currentRoute.key,
        target: stack.key,
      });
    }
    return;
  }
  navigation.dispatch({
    ...(stack.routes.some((route) => route.name === screen)
      ? StackActions.popTo(screen, params)
      : CommonActions.navigate(screen, params)),
    target: stack.key,
  });
}
