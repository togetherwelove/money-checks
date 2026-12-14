import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import type { ReactElement } from "react";

export function primaryHeaderOptions(actions: ReactElement): NativeStackNavigationOptions {
  return {
    headerRight: () => actions,
    unstable_headerRightItems: () => [
      { type: "custom", element: actions, hidesSharedBackground: true },
    ],
  };
}
