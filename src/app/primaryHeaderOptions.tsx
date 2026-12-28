import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import type { ReactElement } from "react";
import { FixedColors } from "../constants/fixedColors";

export function primaryHeaderOptions(actions: ReactElement): NativeStackNavigationOptions {
  return {
    headerTransparent: true,
    headerStyle: { backgroundColor: FixedColors.transparent },
    headerRight: () => actions,
    unstable_headerRightItems: () => [
      { type: "custom", element: actions, hidesSharedBackground: true },
    ],
  };
}
